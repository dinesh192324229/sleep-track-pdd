import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../../core/services/sleep_analyzer.dart';
import '../../core/services/suggestion_engine.dart';
import '../../core/utils/time_utils.dart';
import '../models/admin_overview.dart';
import '../models/sleep_log.dart';
import '../models/suggestion_item.dart';
import '../models/user_profile.dart';

class SleepRepository {
  final FirebaseAuth _auth;
  final FirebaseFirestore _db;

  SleepRepository({
    FirebaseAuth? auth,
    FirebaseFirestore? db,
  })  : _auth = auth ?? FirebaseAuth.instance,
        _db = db ?? FirebaseFirestore.instance;

  Stream<User?> authStateChanges() => _auth.authStateChanges();
  User? get currentAuthUser => _auth.currentUser;

  DocumentReference<Map<String, dynamic>> _userRef(String uid) =>
      _db.collection('users').doc(uid);

  Future<UserProfile> ensureUserProfileDoc(
    User fbUser, {
    String? name,
    String? chronotype,
    int? targetDurationMins,
    String? targetBedtime,
    String? targetWaketime,
    String? caffeineCutoff,
  }) async {
    final ref = _userRef(fbUser.uid);
    final snap = await ref.get();
    if (snap.exists && snap.data() != null) {
      return UserProfile.fromMap(fbUser.uid, snap.data()!);
    }

    final fallbackName = (name != null && name.trim().isNotEmpty)
        ? name.trim()
        : (fbUser.displayName?.trim().isNotEmpty == true
            ? fbUser.displayName!.trim()
            : (fbUser.email?.split('@').first ?? 'Sleeper'));

    final profile = UserProfile(
      id: fbUser.uid,
      name: fallbackName,
      email: fbUser.email ?? '',
      role: 'user',
      chronotype: chronotype ?? 'intermediate',
      targetDurationMins: targetDurationMins ?? 480,
      targetBedtime: targetBedtime ?? '23:00',
      targetWaketime: targetWaketime ?? '07:00',
      caffeineCutoff: caffeineCutoff ?? '14:00',
      createdAt: DateTime.now().toUtc().toIso8601String(),
    );
    await ref.set(profile.toMap());

    const defaults = [
      (
        title: 'Caffeine cutoff by 14:00',
        category: 'caffeine',
        minutesBeforeBed: 540,
      ),
      (
        title: 'Dim overhead lights & use warm lamps',
        category: 'light',
        minutesBeforeBed: 60,
      ),
      (
        title: 'Dock phone outside bed reach (Digital Sunset)',
        category: 'light',
        minutesBeforeBed: 45,
      ),
      (
        title: 'Cool bedroom to 18°C & tidy sleep space',
        category: 'environment',
        minutesBeforeBed: 30,
      ),
      (
        title: '4-7-8 breathing or 10 min paper reading',
        category: 'mindfulness',
        minutesBeforeBed: 15,
      ),
    ];

    final batch = _db.batch();
    final routineCol = ref.collection('routine_items');
    final nowIso = DateTime.now().toUtc().toIso8601String();
    for (final item in defaults) {
      batch.set(routineCol.doc(), {
        'title': item.title,
        'category': item.category,
        'minutes_before_bed': item.minutesBeforeBed,
        'is_active': 1,
        'created_at': nowIso,
      });
    }
    await batch.commit();
    return profile;
  }

  Future<UserProfile> signInWithEmail(String email, String password) async {
    final cred = await _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    return ensureUserProfileDoc(cred.user!);
  }

  Future<UserProfile> register({
    required String name,
    required String email,
    required String password,
    required int targetDurationMins,
    required String targetBedtime,
    required String targetWaketime,
    required String chronotype,
  }) async {
    final cred = await _auth.createUserWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    if (name.trim().isNotEmpty) {
      await cred.user!.updateDisplayName(name.trim());
    }
    return ensureUserProfileDoc(
      cred.user!,
      name: name.trim(),
      chronotype: chronotype,
      targetDurationMins: targetDurationMins,
      targetBedtime: targetBedtime,
      targetWaketime: targetWaketime,
    );
  }

  Future<void> sendPasswordReset(String email) async {
    await _auth.sendPasswordResetEmail(email: email.trim());
  }

  Future<void> signOut() async {
    await _auth.signOut();
  }

  Stream<UserProfile?> watchUserProfile(String uid) {
    return _userRef(uid).snapshots().map((snap) {
      if (!snap.exists || snap.data() == null) return null;
      return UserProfile.fromMap(snap.id, snap.data()!);
    });
  }

  Stream<List<SleepLog>> watchSleepLogs(String uid) {
    return _userRef(uid)
        .collection('sleep_logs')
        .orderBy('sleep_date', descending: true)
        .snapshots()
        .map(
          (snap) => snap.docs
              .map((d) => SleepLog.fromMap(d.id, d.data()))
              .toList(),
        );
  }

  Stream<List<Map<String, dynamic>>> watchRawRoutineItems(String uid) {
    return _userRef(uid).collection('routine_items').snapshots().map(
          (snap) => snap.docs.map((d) => {'id': d.id, ...d.data()}).toList(),
        );
  }

  Stream<List<Map<String, dynamic>>> watchRoutineCompletions(String uid) {
    return _userRef(uid).collection('routine_completions').snapshots().map(
          (snap) => snap.docs.map((d) => {'id': d.id, ...d.data()}).toList(),
        );
  }

  Stream<Map<String, String>> watchSuggestionStates(String uid) {
    return _userRef(uid).collection('suggestion_states').snapshots().map((snap) {
      final map = <String, String>{};
      for (final d in snap.docs) {
        map[d.id] = (d.data()['status'] ?? 'active').toString();
      }
      return map;
    });
  }

  Future<SleepLog> createLog(
    String uid,
    SleepLogInput input,
    UserProfile userGoals,
  ) async {
    final analyzed = SleepAnalyzer.analyzeSleepEntry(
      input,
      userGoals: userGoals,
    );
    final ref =
        await _userRef(uid).collection('sleep_logs').add(analyzed.toMap());
    return SleepLog.fromMap(ref.id, analyzed.toMap());
  }

  Future<SleepLog> updateLog(
    String uid,
    String logId,
    SleepLogInput input,
    UserProfile userGoals,
    String createdAt,
  ) async {
    final analyzed = SleepAnalyzer.analyzeSleepEntry(
      input,
      userGoals: userGoals,
      id: logId,
      createdAt: createdAt.isNotEmpty
          ? createdAt
          : DateTime.now().toUtc().toIso8601String(),
    );
    await _userRef(uid)
        .collection('sleep_logs')
        .doc(logId)
        .set(analyzed.toMap(), SetOptions(merge: true));
    return analyzed;
  }

  Future<void> deleteLog(String uid, String logId) async {
    await _userRef(uid).collection('sleep_logs').doc(logId).delete();
  }

  Future<void> resetDemoData(String uid, UserProfile userGoals) async {
    final col = _userRef(uid).collection('sleep_logs');
    final existing = await col.get();
    final batch = _db.batch();
    for (final d in existing.docs) {
      batch.delete(d.reference);
    }

    const sample = [
      (
        daysAgo: 7,
        bedtime: '23:35',
        waketime: '06:50',
        latency: 32,
        awakeCount: 1,
        awakeMins: 18,
        rest: 3,
        mood: 'tired',
        caf: true,
        scr: true,
        ex: false,
        meal: false,
        str: true,
        wind: false,
        temp: 'warm',
        notes: 'Late iced latte + deadline.'
      ),
      (
        daysAgo: 6,
        bedtime: '23:10',
        waketime: '07:00',
        latency: 16,
        awakeCount: 1,
        awakeMins: 10,
        rest: 4,
        mood: 'refreshed',
        caf: false,
        scr: false,
        ex: true,
        meal: false,
        str: false,
        wind: true,
        temp: 'cool',
        notes: 'Evening walk + cool room.'
      ),
      (
        daysAgo: 5,
        bedtime: '23:55',
        waketime: '06:45',
        latency: 28,
        awakeCount: 2,
        awakeMins: 25,
        rest: 2,
        mood: 'groggy',
        caf: true,
        scr: true,
        ex: false,
        meal: true,
        str: false,
        wind: false,
        temp: 'warm',
        notes: 'Late dinner.'
      ),
      (
        daysAgo: 4,
        bedtime: '23:05',
        waketime: '07:05',
        latency: 12,
        awakeCount: 0,
        awakeMins: 0,
        rest: 5,
        mood: 'energized',
        caf: false,
        scr: false,
        ex: true,
        meal: false,
        str: false,
        wind: true,
        temp: 'cool',
        notes: '4-7-8 breathing worked fast.'
      ),
      (
        daysAgo: 3,
        bedtime: '23:50',
        waketime: '06:55',
        latency: 30,
        awakeCount: 1,
        awakeMins: 15,
        rest: 3,
        mood: 'okay',
        caf: true,
        scr: true,
        ex: false,
        meal: false,
        str: false,
        wind: false,
        temp: 'comfortable',
        notes: 'Screens late.'
      ),
      (
        daysAgo: 2,
        bedtime: '00:30',
        waketime: '07:10',
        latency: 35,
        awakeCount: 2,
        awakeMins: 22,
        rest: 2,
        mood: 'tired',
        caf: true,
        scr: true,
        ex: false,
        meal: false,
        str: true,
        wind: false,
        temp: 'warm',
        notes: 'Restless start.'
      ),
      (
        daysAgo: 1,
        bedtime: '23:15',
        waketime: '07:00',
        latency: 15,
        awakeCount: 1,
        awakeMins: 8,
        rest: 4,
        mood: 'refreshed',
        caf: false,
        scr: false,
        ex: true,
        meal: false,
        str: false,
        wind: true,
        temp: 'cool',
        notes: 'Docked phone early.'
      ),
    ];

    for (final s in sample) {
      final analyzed = SleepAnalyzer.analyzeSleepEntry(
        SleepLogInput(
          sleepDate: isoDateOffset(s.daysAgo),
          bedtime: s.bedtime,
          waketime: s.waketime,
          latencyMins: s.latency,
          awakeningsCount: s.awakeCount,
          awakeMins: s.awakeMins,
          restfulness: s.rest,
          mood: s.mood,
          factorCaffeineLate: s.caf,
          factorScreenBeforeBed: s.scr,
          factorExercise: s.ex,
          factorLateMeal: s.meal,
          factorHighStress: s.str,
          factorWindDown: s.wind,
          roomTemp: s.temp,
          notes: s.notes,
        ),
        userGoals: userGoals,
      );
      batch.set(col.doc(), analyzed.toMap());
    }
    await batch.commit();
  }

  Future<void> updateProfile(
    String uid, {
    required String name,
    required String chronotype,
    required int targetDurationMins,
    required String targetBedtime,
    required String targetWaketime,
    required String caffeineCutoff,
    required UserProfile currentProfile,
  }) async {
    final userRef = _userRef(uid);
    final updated = currentProfile.copyWith(
      name: name.trim(),
      chronotype: chronotype,
      targetDurationMins: targetDurationMins,
      targetBedtime: targetBedtime,
      targetWaketime: targetWaketime,
      caffeineCutoff: caffeineCutoff,
    );

    await userRef.set({
      'name': updated.name,
      'chronotype': updated.chronotype,
      'target_duration_mins': updated.targetDurationMins,
      'target_bedtime': updated.targetBedtime,
      'target_waketime': updated.targetWaketime,
      'caffeine_cutoff': updated.caffeineCutoff,
    }, SetOptions(merge: true));

    // Recalculate historical sleep scores against updated goals
    final logsSnap = await userRef.collection('sleep_logs').get();
    final batch = _db.batch();
    for (final d in logsSnap.docs) {
      final log = SleepLog.fromMap(d.id, d.data());
      final recalc = SleepAnalyzer.analyzeSleepEntry(
        log.toInput(),
        userGoals: updated,
        id: d.id,
        createdAt: log.createdAt,
      );
      batch.update(d.reference, {'sleep_score': recalc.sleepScore});
    }
    await batch.commit();
  }

  Future<void> startTimer(String uid) async {
    final timer = ActiveTimerData(
      startedAt: DateTime.now().toUtc().toIso8601String(),
      notes: '',
    );
    await _userRef(uid).set({'activeTimer': timer.toMap()}, SetOptions(merge: true));
  }

  Future<SleepLogInput> stopTimer(String uid, ActiveTimerData timer) async {
    await _userRef(uid).update({'activeTimer': null});
    final start = DateTime.parse(timer.startedAt).toLocal();
    final end = DateTime.now();
    final bedtime = formatMinutesToHHMM(start.hour * 60 + start.minute);
    var waketime = formatMinutesToHHMM(end.hour * 60 + end.minute);
    if (bedtime == waketime) {
      waketime = formatMinutesToHHMM(end.hour * 60 + end.minute + 1);
    }
    final dateStr = '${start.year.toString().padLeft(4, '0')}-'
        '${start.month.toString().padLeft(2, '0')}-'
        '${start.day.toString().padLeft(2, '0')}';

    return SleepLogInput(
      sleepDate: dateStr,
      bedtime: bedtime,
      waketime: waketime,
      notes: timer.notes,
    );
  }

  Future<void> setSuggestionStatus(
    String uid, {
    required String key,
    required String status,
    RoutineSuggestion? routineSuggestion,
  }) async {
    await _userRef(uid).collection('suggestion_states').doc(key).set({
      'status': status,
      'updated_at': DateTime.now().toUtc().toIso8601String(),
    });
    if (status == 'adopted' && routineSuggestion != null) {
      await _userRef(uid).collection('routine_items').add({
        'title': routineSuggestion.title,
        'category': routineSuggestion.category,
        'minutes_before_bed': routineSuggestion.minutesBeforeBed,
        'is_active': 1,
        'created_at': DateTime.now().toUtc().toIso8601String(),
      });
    }
  }

  Future<void> addRoutineItem(
    String uid, {
    required String title,
    String category = 'mindfulness',
    int minutesBeforeBed = 30,
  }) async {
    await _userRef(uid).collection('routine_items').add({
      'title': title.trim(),
      'category': category,
      'minutes_before_bed': minutesBeforeBed,
      'is_active': 1,
      'created_at': DateTime.now().toUtc().toIso8601String(),
    });
  }

  Future<void> toggleRoutineItem(String uid, String itemId) async {
    final today = todayIsoDate();
    final compId = '${itemId}_$today';
    final compRef =
        _userRef(uid).collection('routine_completions').doc(compId);
    final snap = await compRef.get();
    if (snap.exists) {
      await compRef.delete();
    } else {
      await compRef.set({
        'routine_item_id': itemId,
        'completed_date': today,
      });
    }
  }

  Future<void> deleteRoutineItem(String uid, String itemId) async {
    await _userRef(uid).collection('routine_items').doc(itemId).delete();
  }

  // --- Admin Operations ---

  Future<UserProfile> adminSignIn(String email, String password) async {
    final cred = await _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    final profile = await ensureUserProfileDoc(cred.user!);
    if (!profile.isAdmin) {
      await _auth.signOut();
      throw Exception(
          'Access denied. Administrator role is required in Firestore.');
    }
    return profile;
  }

  Future<AdminOverview> getAdminOverview() async {
    final current = _auth.currentUser;
    if (current == null) {
      throw Exception('Administrator authentication required.');
    }
    final adminProfile = await ensureUserProfileDoc(current);
    if (!adminProfile.isAdmin) {
      throw Exception('Administrator role required.');
    }

    final usersSnap = await _db.collection('users').get();
    final nonAdmins = usersSnap.docs
        .map((d) => UserProfile.fromMap(d.id, d.data()))
        .where((u) => !u.isAdmin)
        .toList();

    var totalLogs = 0;
    var scoreSum = 0;
    var scoredUsers = 0;
    var atRiskCount = 0;
    var activeUsers7d = 0;
    final sevenStr = isoDateOffset(7);

    final tracked = <AdminTrackedUser>[];
    for (final u in nonAdmins) {
      final logsSnap = await _userRef(u.id)
          .collection('sleep_logs')
          .orderBy('sleep_date', descending: true)
          .get();
      final logs =
          logsSnap.docs.map((d) => SleepLog.fromMap(d.id, d.data())).toList();
      final metrics =
          SleepAnalyzer.computeDashboardMetrics(logs, userGoals: u);
      final correlations = SleepAnalyzer.computeFactorCorrelations(logs);
      final suggestions = SuggestionEngine.generateSuggestions(
        logs: logs,
        metrics: metrics,
        correlations: correlations,
        userGoals: u,
      );

      totalLogs += logs.length;
      if (logs.isNotEmpty) {
        scoreSum += metrics.avgScore;
        scoredUsers += 1;
        if (logs.first.sleepDate.compareTo(sevenStr) >= 0) {
          activeUsers7d += 1;
        }
      }

      var status = 'No Data';
      if (logs.isNotEmpty) {
        if (metrics.avgScore < 68 || metrics.sleepDebt7dMins >= 240) {
          status = 'At Risk';
          atRiskCount += 1;
        } else if (metrics.avgScore < 80 || metrics.consistencyPct < 75) {
          status = 'Monitor';
        } else {
          status = 'Optimal';
        }
      }

      tracked.add(
        AdminTrackedUser(
          id: u.id,
          name: u.name,
          email: u.email,
          chronotype: u.chronotype,
          targetDurationMins: u.targetDurationMins,
          totalLogs: logs.length,
          latestSleepDate: logs.isNotEmpty ? logs.first.sleepDate : null,
          avgScore: metrics.avgScore,
          avgDurationMins: metrics.avgDurationMins,
          avgEfficiency: metrics.avgEfficiency,
          consistencyPct: metrics.consistencyPct,
          sleepDebt7dMins: metrics.sleepDebt7dMins,
          status: status,
          topIssue: suggestions.isNotEmpty ? suggestions.first.title : 'On track',
        ),
      );
    }

    return AdminOverview(
      admin: adminProfile,
      summary: AdminSummary(
        totalUsers: tracked.length,
        activeUsers7d: activeUsers7d,
        totalLogs: totalLogs,
        platformAvgScore: scoredUsers > 0 ? (scoreSum / scoredUsers).round() : 0,
        atRiskCount: atRiskCount,
      ),
      users: tracked,
    );
  }

  Future<AdminUserDetail> getAdminUserDetail(String userId) async {
    final userSnap = await _userRef(userId).get();
    if (!userSnap.exists || userSnap.data() == null) {
      throw Exception('User not found.');
    }
    final target = UserProfile.fromMap(userSnap.id, userSnap.data()!);
    final logsSnap = await _userRef(userId)
        .collection('sleep_logs')
        .orderBy('sleep_date', descending: true)
        .get();
    final logs =
        logsSnap.docs.map((d) => SleepLog.fromMap(d.id, d.data())).toList();
    final metrics =
        SleepAnalyzer.computeDashboardMetrics(logs, userGoals: target);
    final correlations = SleepAnalyzer.computeFactorCorrelations(logs);
    final suggestions = SuggestionEngine.generateSuggestions(
      logs: logs,
      metrics: metrics,
      correlations: correlations,
      userGoals: target,
    );
    final hypnogram = SleepAnalyzer.generateNightHypnogram(metrics.latestLog);

    return AdminUserDetail(
      user: target,
      metrics: metrics,
      correlations: correlations,
      suggestions: suggestions,
      hypnogram: hypnogram,
      logs: logs,
    );
  }
}
