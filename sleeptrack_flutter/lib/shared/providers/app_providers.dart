import 'dart:math' as math;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/sleep_analyzer.dart';
import '../../core/services/suggestion_engine.dart';
import '../../core/utils/time_utils.dart';
import '../../data/models/admin_overview.dart';
import '../../data/models/routine_item.dart';
import '../../data/models/sleep_log.dart';
import '../../data/models/sleep_metrics.dart';
import '../../data/models/suggestion_item.dart';
import '../../data/models/user_profile.dart';
import '../../data/repositories/sleep_repository.dart';

final sleepRepositoryProvider = Provider<SleepRepository>((ref) {
  return SleepRepository();
});

final authStateProvider = StreamProvider<User?>((ref) {
  return ref.watch(sleepRepositoryProvider).authStateChanges();
});

final userProfileProvider = StreamProvider<UserProfile?>((ref) {
  final authUser = ref.watch(authStateProvider).value;
  if (authUser == null) return Stream.value(null);
  final repo = ref.watch(sleepRepositoryProvider);
  // Ensure profile doc exists on first sign-in
  repo.ensureUserProfileDoc(authUser);
  return repo.watchUserProfile(authUser.uid);
});

final sleepLogsProvider = StreamProvider<List<SleepLog>>((ref) {
  final authUser = ref.watch(authStateProvider).value;
  if (authUser == null) return Stream.value(const []);
  return ref.watch(sleepRepositoryProvider).watchSleepLogs(authUser.uid);
});

final rawRoutineItemsProvider =
    StreamProvider<List<Map<String, dynamic>>>((ref) {
  final authUser = ref.watch(authStateProvider).value;
  if (authUser == null) return Stream.value(const []);
  return ref.watch(sleepRepositoryProvider).watchRawRoutineItems(authUser.uid);
});

final routineCompletionsProvider =
    StreamProvider<List<Map<String, dynamic>>>((ref) {
  final authUser = ref.watch(authStateProvider).value;
  if (authUser == null) return Stream.value(const []);
  return ref
      .watch(sleepRepositoryProvider)
      .watchRoutineCompletions(authUser.uid);
});

final suggestionStatesProvider = StreamProvider<Map<String, String>>((ref) {
  final authUser = ref.watch(authStateProvider).value;
  if (authUser == null) return Stream.value(const {});
  return ref
      .watch(sleepRepositoryProvider)
      .watchSuggestionStates(authUser.uid);
});

class DashboardBundle {
  final UserProfile user;
  final List<SleepLog> logs;
  final DashboardMetrics metrics;
  final List<FactorCorrelation> correlations;
  final List<SuggestionItem> suggestions;
  final RoutineState routine;
  final List<HypnogramSegment> hypnogram;
  final List<CircadianAnchor> circadianSchedule;
  final RecoveryPlan recoveryPlan;

  const DashboardBundle({
    required this.user,
    required this.logs,
    required this.metrics,
    required this.correlations,
    required this.suggestions,
    required this.routine,
    required this.hypnogram,
    required this.circadianSchedule,
    required this.recoveryPlan,
  });
}

final dashboardBundleProvider = Provider<AsyncValue<DashboardBundle?>>((ref) {
  final authAsync = ref.watch(authStateProvider);
  final profileAsync = ref.watch(userProfileProvider);
  final logsAsync = ref.watch(sleepLogsProvider);
  final routineAsync = ref.watch(rawRoutineItemsProvider);
  final compsAsync = ref.watch(routineCompletionsProvider);
  final statesAsync = ref.watch(suggestionStatesProvider);

  if (authAsync.isLoading) return const AsyncValue.loading();
  final authUser = authAsync.value;
  if (authUser == null) return const AsyncValue.data(null);

  if (profileAsync.isLoading || logsAsync.isLoading) {
    return const AsyncValue.loading();
  }
  if (profileAsync.hasError) {
    return AsyncValue.error(profileAsync.error!, profileAsync.stackTrace!);
  }
  if (logsAsync.hasError) {
    return AsyncValue.error(logsAsync.error!, logsAsync.stackTrace!);
  }

  final user = profileAsync.value;
  if (user == null) return const AsyncValue.loading();

  final logs = logsAsync.value ?? const [];
  final rawRoutines = routineAsync.value ?? const [];
  final comps = compsAsync.value ?? const [];
  final stateMap = statesAsync.value ?? const {};

  final today = todayIsoDate();
  final doneToday = comps
      .where((c) => c['completed_date'] == today)
      .map((c) => (c['routine_item_id'] ?? '').toString())
      .toSet();
  final weekAgoStr = isoDateOffset(6);
  final recentCount = comps
      .where((c) => (c['completed_date'] ?? '').toString().compareTo(weekAgoStr) >= 0)
      .length;
  final weeklyAdherencePct = rawRoutines.isNotEmpty
      ? math.min(100, ((recentCount / (rawRoutines.length * 7)) * 100).round())
      : 0;

  final routineItems = rawRoutines
      .map((r) {
        final id = (r['id'] ?? '').toString();
        return RoutineItem.fromMap(
          id,
          r,
          completedToday: doneToday.contains(id),
        );
      })
      .toList()
    ..sort((a, b) => b.minutesBeforeBed.compareTo(a.minutesBeforeBed));

  final metrics = SleepAnalyzer.computeDashboardMetrics(logs, userGoals: user);
  final correlations = SleepAnalyzer.computeFactorCorrelations(logs);
  final suggestions = SuggestionEngine.generateSuggestions(
    logs: logs,
    metrics: metrics,
    correlations: correlations,
    userGoals: user,
    stateMap: stateMap,
  );

  return AsyncValue.data(
    DashboardBundle(
      user: user,
      logs: logs,
      metrics: metrics,
      correlations: correlations,
      suggestions: suggestions,
      routine: RoutineState(
        date: today,
        weeklyAdherencePct: weeklyAdherencePct,
        items: routineItems,
      ),
      hypnogram: SleepAnalyzer.generateNightHypnogram(metrics.latestLog),
      circadianSchedule: SleepAnalyzer.computeCircadianSchedule(user),
      recoveryPlan: SleepAnalyzer.computeRecoveryPlan(logs, metrics, user),
    ),
  );
});

final adminOverviewProvider = FutureProvider<AdminOverview>((ref) {
  return ref.watch(sleepRepositoryProvider).getAdminOverview();
});
