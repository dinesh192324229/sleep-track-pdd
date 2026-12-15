import 'dart:math' as math;
import 'package:intl/intl.dart';
import '../../data/models/sleep_log.dart';
import '../../data/models/sleep_metrics.dart';
import '../../data/models/user_profile.dart';
import '../utils/time_utils.dart';

class SleepAnalyzer {
  SleepAnalyzer._();

  static ({double deepPct, double remPct, double lightPct})
      estimateSleepArchitecture({
    required int actualSleepMins,
    required int awakeningsCount,
    required bool factorExercise,
    required bool factorWindDown,
    required bool factorAlcohol,
    required bool factorCaffeineLate,
    required bool factorScreenBeforeBed,
    required bool factorHighStress,
    required String roomTemp,
  }) {
    final actualHours = actualSleepMins / 60.0;
    var deep = 19.0;
    var rem = 22.0;

    if (actualHours < 6) {
      rem -= (6 - actualHours) * 2.5;
      deep -= (6 - actualHours) * 1.0;
    } else if (actualHours >= 7 && actualHours <= 9) {
      deep += 1.5;
      rem += 1.5;
    }

    if (factorExercise) deep += 2.5;
    if (factorWindDown) deep += 1.0;
    if (factorAlcohol) {
      rem -= 4.5;
      deep -= 1.5;
    }
    if (factorCaffeineLate) deep -= 2.5;
    if (factorScreenBeforeBed) rem -= 1.8;
    if (factorHighStress) {
      deep -= 2.0;
      rem -= 1.5;
    }
    if (roomTemp == 'warm') deep -= 2.0;
    if (roomTemp == 'cool') deep += 1.2;
    if (awakeningsCount > 1) {
      deep -= math.min(4.0, (awakeningsCount - 1) * 1.5);
      rem -= math.min(3.0, (awakeningsCount - 1) * 1.0);
    }

    deep = clampDouble((deep * 10).round() / 10.0, 8.0, 30.0);
    rem = clampDouble((rem * 10).round() / 10.0, 10.0, 32.0);
    final light = ((100.0 - deep - rem) * 10).round() / 10.0;

    return (deepPct: deep, remPct: rem, lightPct: light);
  }

  static SleepLog analyzeSleepEntry(
    SleepLogInput input, {
    UserProfile? userGoals,
    String id = '',
    String? createdAt,
  }) {
    final targetDuration = userGoals?.targetDurationMins ?? 480;
    final targetBedtime = userGoals?.targetBedtime ?? '23:00';

    final timeInBedMins =
        computeTimeInBedMinutes(input.bedtime, input.waketime);
    final latencyMins = clampInt(input.latencyMins, 0, 240);
    final awakeningsCount = clampInt(input.awakeningsCount, 0, 20);
    final awakeMins = clampInt(input.awakeMins, 0, 240);
    final restfulness = clampInt(input.restfulness, 1, 5);

    final nonSleepMins =
        math.min<int>(timeInBedMins - 15, latencyMins + awakeMins);
    final actualSleepMins =
        math.max<int>(15, timeInBedMins - math.max<int>(0, nonSleepMins));
    final sleepEfficiency =
        ((actualSleepMins / timeInBedMins) * 1000).round() / 10.0;

    final durationRatio = actualSleepMins / targetDuration;
    double durationScore;
    if (durationRatio >= 0.95 && durationRatio <= 1.12) {
      durationScore = 40.0;
    } else if (durationRatio < 0.95) {
      durationScore = clampDouble(
          40.0 * math.pow(durationRatio / 0.95, 1.35).toDouble(), 4.0, 40.0);
    } else {
      durationScore =
          clampDouble(40.0 - (durationRatio - 1.12) * 30.0, 25.0, 40.0);
    }

    final efficiencyScore =
        clampDouble(((sleepEfficiency - 60.0) / 33.0) * 25.0, 0.0, 25.0);
    final restfulnessScore = ((restfulness - 1) / 4.0) * 16.0 + 4.0;

    var continuityScore = 15.0;
    if (latencyMins > 30) {
      continuityScore -= math.min(5.0, (latencyMins - 30) / 10.0);
    }
    if (awakeningsCount > 1) {
      continuityScore -= math.min(5.0, (awakeningsCount - 1) * 1.8);
    }
    final targetOffset = bedtimeToMidnightOffset(targetBedtime);
    final actualOffset = bedtimeToMidnightOffset(input.bedtime);
    final bedDrift = (actualOffset - targetOffset).abs();
    if (bedDrift > 45) {
      continuityScore -= math.min(5.0, (bedDrift - 45) / 25.0);
    }
    continuityScore = clampDouble(continuityScore, 0.0, 15.0);

    final sleepScore = clampInt(
      (durationScore + efficiencyScore + restfulnessScore + continuityScore)
          .round(),
      10,
      100,
    );

    final roomTemp = const ['cool', 'comfortable', 'warm']
            .contains(input.roomTemp)
        ? input.roomTemp
        : 'comfortable';
    final noiseLevel = const ['quiet', 'moderate', 'noisy']
            .contains(input.noiseLevel)
        ? input.noiseLevel
        : 'quiet';
    final safeNotes =
        input.notes.length > 1000 ? input.notes.substring(0, 1000) : input.notes;

    final stages = estimateSleepArchitecture(
      actualSleepMins: actualSleepMins,
      awakeningsCount: awakeningsCount,
      factorExercise: input.factorExercise,
      factorWindDown: input.factorWindDown,
      factorAlcohol: input.factorAlcohol,
      factorCaffeineLate: input.factorCaffeineLate,
      factorScreenBeforeBed: input.factorScreenBeforeBed,
      factorHighStress: input.factorHighStress,
      roomTemp: roomTemp,
    );

    return SleepLog(
      id: id,
      sleepDate: input.sleepDate,
      bedtime: formatMinutesToHHMM(parseTimeToMinutes(input.bedtime)),
      waketime: formatMinutesToHHMM(parseTimeToMinutes(input.waketime)),
      latencyMins: latencyMins,
      awakeningsCount: awakeningsCount,
      awakeMins: awakeMins,
      timeInBedMins: timeInBedMins,
      actualSleepMins: actualSleepMins,
      sleepEfficiency: sleepEfficiency,
      restfulness: restfulness,
      mood: input.mood.isEmpty ? 'okay' : input.mood,
      sleepScore: sleepScore,
      deepPct: stages.deepPct,
      remPct: stages.remPct,
      lightPct: stages.lightPct,
      factorCaffeineLate: input.factorCaffeineLate ? 1 : 0,
      factorScreenBeforeBed: input.factorScreenBeforeBed ? 1 : 0,
      factorExercise: input.factorExercise ? 1 : 0,
      factorLateMeal: input.factorLateMeal ? 1 : 0,
      factorAlcohol: input.factorAlcohol ? 1 : 0,
      factorHighStress: input.factorHighStress ? 1 : 0,
      factorWindDown: input.factorWindDown ? 1 : 0,
      roomTemp: roomTemp,
      noiseLevel: noiseLevel,
      notes: safeNotes,
      createdAt: createdAt ?? DateTime.now().toUtc().toIso8601String(),
    );
  }

  static List<SleepCycleWindow> computeSleepCycles({
    String targetWakeTime = '07:00',
    int latencyMins = 15,
  }) {
    final wakeMins = parseTimeToMinutes(targetWakeTime);
    return [6, 5, 4].map((count) {
      final sleepDuration = count * 90;
      final fallAsleepMins = wakeMins - sleepDuration;
      final getInBedMins = fallAsleepMins - latencyMins;
      return SleepCycleWindow(
        cycles: count,
        sleepHours: sleepDuration / 60.0,
        sleepMins: sleepDuration,
        recommendedBedtime: formatMinutesToHHMM(getInBedMins),
        fallAsleepBy: formatMinutesToHHMM(fallAsleepMins),
        label: count == 5
            ? 'Optimal (5 cycles)'
            : count == 6
                ? 'Extended Recovery (6 cycles)'
                : 'Minimum Viable (4 cycles)',
      );
    }).toList();
  }

  static DashboardMetrics computeDashboardMetrics(
    List<SleepLog> logs, {
    UserProfile? userGoals,
  }) {
    final targetDuration = userGoals?.targetDurationMins ?? 480;
    final targetWake = userGoals?.targetWaketime ?? '07:00';
    final targetBed = userGoals?.targetBedtime ?? '23:00';

    if (logs.isEmpty) {
      return DashboardMetrics(
        totalLogs: 0,
        latestLog: null,
        avgScore: 0,
        avgDurationMins: 0,
        avgEfficiency: 0,
        avgLatencyMins: 0,
        avgRestfulness: 0,
        consistencyPct: 0,
        bedtimeStdDevMins: 0,
        waketimeStdDevMins: 0,
        sleepDebt7dMins: 0,
        socialJetlagMins: 0,
        avgBedtime: targetBed,
        avgWaketime: targetWake,
        architectureAvg:
            const SleepArchitectureAvg(deepPct: 0, remPct: 0, lightPct: 0),
        scoreTrendDelta: 0,
        cycleWindows: computeSleepCycles(targetWakeTime: targetWake),
      );
    }

    final recent7 = logs.take(7).toList();
    final prev7 = logs.skip(7).take(7).toList();

    final avgScore =
        meanList(recent7.map((l) => l.sleepScore).toList()).round();
    final prevAvgScore = prev7.isNotEmpty
        ? meanList(prev7.map((l) => l.sleepScore).toList())
        : avgScore.toDouble();
    final scoreTrendDelta =
        ((avgScore - prevAvgScore) * 10).round() / 10.0;

    final avgDurationMins =
        meanList(recent7.map((l) => l.actualSleepMins).toList()).round();
    final avgEfficiency =
        (meanList(recent7.map((l) => l.sleepEfficiency).toList()) * 10)
                .round() /
            10.0;
    final avgLatencyMins =
        meanList(recent7.map((l) => l.latencyMins).toList()).round();
    final avgRestfulness =
        (meanList(recent7.map((l) => l.restfulness).toList()) * 10).round() /
            10.0;

    final bedOffsets =
        recent7.map((l) => bedtimeToMidnightOffset(l.bedtime)).toList();
    final wakeOffsets =
        recent7.map((l) => parseTimeToMinutes(l.waketime)).toList();
    final bedtimeStdDevMins = stdDevList(bedOffsets).round();
    final waketimeStdDevMins = stdDevList(wakeOffsets).round();

    final avgStdDev = (bedtimeStdDevMins + waketimeStdDevMins) / 2.0;
    final consistencyPct = clampInt(
      (100 - math.max(0.0, avgStdDev - 10) * 1.1).round(),
      20,
      100,
    );

    final rawDebt = recent7.fold<int>(
      0,
      (debt, l) => debt + (targetDuration - l.actualSleepMins),
    );
    final sleepDebt7dMins = math.max(0, rawDebt);

    final weekdayMids = <double>[];
    final weekendMids = <double>[];
    for (final log in logs.take(21)) {
      final d = DateTime.tryParse('${log.sleepDate}T12:00:00Z');
      if (d == null) continue;
      // DateTime.weekday: 1=Mon..5=Fri, 6=Sat, 7=Sun (matches Fri/Sat nights -> Sat/Sun mornings)
      final midpoint =
          bedtimeToMidnightOffset(log.bedtime) + log.timeInBedMins / 2.0;
      if (d.weekday == DateTime.friday || d.weekday == DateTime.saturday) {
        weekendMids.add(midpoint);
      } else {
        weekdayMids.add(midpoint);
      }
    }
    final socialJetlagMins = weekdayMids.isNotEmpty && weekendMids.isNotEmpty
        ? (meanList(weekendMids) - meanList(weekdayMids)).abs().round()
        : 0;

    return DashboardMetrics(
      totalLogs: logs.length,
      latestLog: logs.first,
      avgScore: avgScore,
      avgDurationMins: avgDurationMins,
      avgEfficiency: avgEfficiency,
      avgLatencyMins: avgLatencyMins,
      avgRestfulness: avgRestfulness,
      consistencyPct: consistencyPct,
      bedtimeStdDevMins: bedtimeStdDevMins,
      waketimeStdDevMins: waketimeStdDevMins,
      sleepDebt7dMins: sleepDebt7dMins,
      socialJetlagMins: socialJetlagMins,
      avgBedtime: formatMinutesToHHMM(meanList(bedOffsets)),
      avgWaketime: formatMinutesToHHMM(meanList(wakeOffsets)),
      architectureAvg: SleepArchitectureAvg(
        deepPct:
            (meanList(recent7.map((l) => l.deepPct).toList()) * 10).round() /
                10.0,
        remPct:
            (meanList(recent7.map((l) => l.remPct).toList()) * 10).round() /
                10.0,
        lightPct:
            (meanList(recent7.map((l) => l.lightPct).toList()) * 10).round() /
                10.0,
      ),
      scoreTrendDelta: scoreTrendDelta,
      cycleWindows: computeSleepCycles(
        targetWakeTime: targetWake,
        latencyMins: math.max(10, avgLatencyMins),
      ),
    );
  }

  static List<FactorCorrelation> computeFactorCorrelations(
    List<SleepLog> logs,
  ) {
    if (logs.length < 3) return [];

    final factors = <({
      String key,
      String label,
      int Function(SleepLog) getter,
    })>[
      (
        key: 'factor_caffeine_late',
        label: 'Late Caffeine (after 2 PM)',
        getter: (l) => l.factorCaffeineLate,
      ),
      (
        key: 'factor_screen_before_bed',
        label: 'Screens Within 1h of Bed',
        getter: (l) => l.factorScreenBeforeBed,
      ),
      (
        key: 'factor_exercise',
        label: 'Daytime Exercise',
        getter: (l) => l.factorExercise,
      ),
      (
        key: 'factor_late_meal',
        label: 'Late Heavy Meal',
        getter: (l) => l.factorLateMeal,
      ),
      (
        key: 'factor_alcohol',
        label: 'Evening Alcohol',
        getter: (l) => l.factorAlcohol,
      ),
      (
        key: 'factor_high_stress',
        label: 'High Evening Stress',
        getter: (l) => l.factorHighStress,
      ),
      (
        key: 'factor_wind_down',
        label: 'Wind-Down Routine',
        getter: (l) => l.factorWindDown,
      ),
    ];

    final results = <FactorCorrelation>[];
    for (final f in factors) {
      final withF = logs.where((l) => f.getter(l) == 1).toList();
      final withoutF = logs.where((l) => f.getter(l) == 0).toList();
      if (withF.isNotEmpty && withoutF.isNotEmpty) {
        final scoreDelta = ((meanList(withF.map((l) => l.sleepScore).toList()) -
                    meanList(withoutF.map((l) => l.sleepScore).toList())) *
                10)
                .round() /
            10.0;
        final durationDeltaMins =
            (meanList(withF.map((l) => l.actualSleepMins).toList()) -
                    meanList(withoutF.map((l) => l.actualSleepMins).toList()))
                .round();
        final latencyDeltaMins =
            (meanList(withF.map((l) => l.latencyMins).toList()) -
                    meanList(withoutF.map((l) => l.latencyMins).toList()))
                .round();
        results.add(
          FactorCorrelation(
            key: f.key,
            label: f.label,
            occurrences: withF.length,
            totalLogs: logs.length,
            scoreDelta: scoreDelta,
            durationDeltaMins: durationDeltaMins,
            latencyDeltaMins: latencyDeltaMins,
            impactDirection: scoreDelta >= 2
                ? 'positive'
                : scoreDelta <= -2
                    ? 'negative'
                    : 'neutral',
          ),
        );
      }
    }

    final coolLogs = logs.where((l) => l.roomTemp == 'cool').toList();
    final warmLogs = logs.where((l) => l.roomTemp == 'warm').toList();
    if (coolLogs.isNotEmpty && warmLogs.isNotEmpty) {
      final scoreDelta = ((meanList(coolLogs.map((l) => l.sleepScore).toList()) -
                  meanList(warmLogs.map((l) => l.sleepScore).toList())) *
              10)
              .round() /
          10.0;
      results.add(
        FactorCorrelation(
          key: 'room_temp_cool',
          label: 'Cool Bedroom vs Warm',
          occurrences: coolLogs.length,
          totalLogs: logs.length,
          scoreDelta: scoreDelta,
          durationDeltaMins:
              (meanList(coolLogs.map((l) => l.actualSleepMins).toList()) -
                      meanList(warmLogs.map((l) => l.actualSleepMins).toList()))
                  .round(),
          latencyDeltaMins:
              (meanList(coolLogs.map((l) => l.latencyMins).toList()) -
                      meanList(warmLogs.map((l) => l.latencyMins).toList()))
                  .round(),
          impactDirection: scoreDelta >= 2
              ? 'positive'
              : scoreDelta <= -2
                  ? 'negative'
                  : 'neutral',
        ),
      );
    }

    results.sort(
        (a, b) => b.scoreDelta.abs().compareTo(a.scoreDelta.abs()));
    return results;
  }

  static List<HypnogramSegment> generateNightHypnogram(SleepLog? log) {
    if (log == null) return [];
    final totalMins = math.max(60, log.timeInBedMins).toDouble();
    final latency =
        math.min(totalMins - 30, math.max(0, log.latencyMins).toDouble());
    final bedStartMins = parseTimeToMinutes(log.bedtime);

    final segments = <HypnogramSegment>[];
    var cursor = 0.0;

    void pushSeg(String stage, double durationMins) {
      if (durationMins <= 0) return;
      segments.add(
        HypnogramSegment(
          stage: stage,
          startOffset: cursor,
          endOffset: cursor + durationMins,
          durationMins: durationMins.round(),
          startTime: formatMinutesToHHMM(bedStartMins + cursor),
          endTime: formatMinutesToHHMM(bedStartMins + cursor + durationMins),
        ),
      );
      cursor += durationMins;
    }

    if (latency > 0) {
      pushSeg('Awake', latency);
    }

    final sleepMins = totalMins - latency;
    final numCycles = math.max(1, (sleepMins / 90.0).round());
    final cycleDur = sleepMins / numCycles;
    final awakenings = math.max(0, log.awakeningsCount);
    final awakePerEvent = awakenings > 0
        ? math.max(4, ((log.awakeMins > 0 ? log.awakeMins : 10) / awakenings).round())
        : 0;

    for (var c = 0; c < numCycles; c++) {
      final progress = numCycles == 1 ? 0.5 : c / (numCycles - 1);
      final deepShare = clampDouble(
          (log.deepPct / 100.0) * (1.45 - progress * 0.95), 0.04, 0.42);
      final remShare = clampDouble(
          (log.remPct / 100.0) * (0.55 + progress * 0.95), 0.08, 0.42);
      final lightShare = math.max(0.2, 1.0 - deepShare - remShare);

      final awakeInCycle = c > 0 && c <= awakenings
          ? math.min(awakePerEvent.toDouble(), cycleDur * 0.25)
          : 0.0;
      final netCycle = cycleDur - awakeInCycle;

      final l1 = (netCycle * lightShare * 0.55).roundToDouble();
      final deep = (netCycle * deepShare).roundToDouble();
      final l2 = (netCycle * lightShare * 0.45).roundToDouble();
      final rem =
          math.max(5.0, (netCycle - l1 - deep - l2).roundToDouble());

      pushSeg('Light', l1);
      pushSeg('Deep', deep);
      pushSeg('Light', l2);
      pushSeg('REM', rem);
      if (awakeInCycle > 0) {
        pushSeg('Awake', awakeInCycle);
      }
    }

    return segments;
  }

  static List<CircadianAnchor> computeCircadianSchedule(
    UserProfile? userGoals,
  ) {
    final wakeMins =
        parseTimeToMinutes(userGoals?.targetWaketime ?? '07:00');
    final bedMins = parseTimeToMinutes(userGoals?.targetBedtime ?? '23:00');
    final caffeineCutoff = userGoals?.caffeineCutoff ?? '14:00';

    return [
      CircadianAnchor(
        id: 'sunlight',
        label: 'Morning Sunlight',
        time: formatMinutesToHHMM(wakeMins + 20),
        minutes: (wakeMins + 20) % 1440,
        colorValue: 0xFFFBBF24,
        desc: '10–15m outdoor light sets circadian melatonin timer',
      ),
      CircadianAnchor(
        id: 'peak_focus',
        label: 'Cognitive Peak',
        time: formatMinutesToHHMM(wakeMins + 180),
        minutes: (wakeMins + 180) % 1440,
        colorValue: 0xFF38BDF8,
        desc: 'Highest alertness window for deep analytical work',
      ),
      CircadianAnchor(
        id: 'caffeine_cutoff',
        label: 'Caffeine Cutoff',
        time: caffeineCutoff,
        minutes: parseTimeToMinutes(caffeineCutoff),
        colorValue: 0xFFFB7185,
        desc: 'Switch to decaf or herbal tea (8–9h clearance)',
      ),
      CircadianAnchor(
        id: 'last_meal',
        label: 'Last Heavy Meal',
        time: formatMinutesToHHMM(bedMins - 165),
        minutes: ((bedMins - 165) % 1440 + 1440) % 1440,
        colorValue: 0xFFF59E0B,
        desc: 'Finish dinner 2.5–3h before bed for core cooling',
      ),
      CircadianAnchor(
        id: 'wind_down',
        label: 'Digital Sunset',
        time: formatMinutesToHHMM(bedMins - 45),
        minutes: ((bedMins - 45) % 1440 + 1440) % 1440,
        colorValue: 0xFFA78BFA,
        desc: 'Dim lights, dock screens, start relaxation routine',
      ),
      CircadianAnchor(
        id: 'bedtime',
        label: 'Target Lights Out',
        time: formatMinutesToHHMM(bedMins),
        minutes: bedMins,
        colorValue: 0xFF818CF8,
        desc: 'Optimal sleep onset window',
      ),
      CircadianAnchor(
        id: 'waketime',
        label: 'Target Wake',
        time: formatMinutesToHHMM(wakeMins),
        minutes: wakeMins,
        colorValue: 0xFF2DD4BF,
        desc: 'Consistent morning anchor time',
      ),
    ];
  }

  static RecoveryPlan computeRecoveryPlan(
    List<SleepLog> logs,
    DashboardMetrics metrics,
    UserProfile? userGoals,
  ) {
    final debtMins = metrics.sleepDebt7dMins;
    final targetBed =
        parseTimeToMinutes(userGoals?.targetBedtime ?? '23:00');
    final daysNeeded =
        debtMins <= 30 ? 0 : math.min(5, (debtMins / 40.0).ceil());
    final extraPerNight = daysNeeded > 0
        ? math.min(45, (debtMins / daysNeeded).round())
        : 0;

    final schedule = <RecoveryStep>[];
    for (var i = 0; i < daysNeeded; i++) {
      final d = DateTime.now().add(Duration(days: i));
      schedule.add(
        RecoveryStep(
          dayLabel: i == 0
              ? 'Tonight'
              : i == 1
                  ? 'Tomorrow'
                  : DateFormat('EEE').format(d),
          recommendedBedtime: formatMinutesToHHMM(targetBed - extraPerNight),
          extraMins: extraPerNight,
        ),
      );
    }

    final sortedDates = logs.map((l) => l.sleepDate).toSet().toList()
      ..sort((a, b) => b.compareTo(a));
    var streak = 0;
    if (sortedDates.isNotEmpty) {
      final initialDate = DateTime.tryParse('${sortedDates.first}T12:00:00Z');
      if (initialDate != null) {
        var prev = initialDate;
        streak = 1;
        for (var i = 1; i < sortedDates.length; i++) {
          final cur = DateTime.tryParse('${sortedDates[i]}T12:00:00Z');
          if (cur == null) break;
          if (prev.difference(cur).inDays == 1) {
            streak += 1;
            prev = cur;
          } else {
            break;
          }
        }
      }
    }

    final highScores = logs.where((l) => l.sleepScore >= 85).length;
    final screenFreeNights =
        logs.where((l) => l.factorScreenBeforeBed == 0).length;

    return RecoveryPlan(
      debtMins: debtMins,
      extraPerNight: extraPerNight,
      daysNeeded: daysNeeded,
      schedule: schedule,
      streak: streak,
      badges: [
        SleepBadge(
          id: 'streak_7',
          name: '7-Night Tracker',
          icon: '🔥',
          unlocked: streak >= 7,
          detail: '$streak day streak',
        ),
        SleepBadge(
          id: 'score_85',
          name: '85+ Score Club',
          icon: '★',
          unlocked: highScores >= 3,
          detail: '$highScores elite nights',
        ),
        SleepBadge(
          id: 'circadian',
          name: 'Circadian Anchor',
          icon: '⏱',
          unlocked: metrics.consistencyPct >= 80,
          detail: '${metrics.consistencyPct}% consistency',
        ),
        SleepBadge(
          id: 'digital_detox',
          name: 'Digital Sunset',
          icon: '🌙',
          unlocked: screenFreeNights >= 5,
          detail: '$screenFreeNights screen-free nights',
        ),
      ],
    );
  }

  static SimulationResult simulate({
    required DashboardMetrics metrics,
    required List<FactorCorrelation> correlations,
    required int extraSleepMins,
    required bool cutCaffeine,
    required bool cutScreens,
    required bool addExercise,
    required bool coolRoom,
    required bool addWindDown,
  }) {
    final baseScore = metrics.avgScore > 0 ? metrics.avgScore : 70;
    var delta = (extraSleepMins / 15.0) * 2.2;

    void addImpact(String key, bool enabled, double fallback) {
      if (!enabled) return;
      final idx = correlations.indexWhere((x) => x.key == key);
      if (idx != -1) {
        delta += correlations[idx].scoreDelta.abs() * 0.75;
      } else {
        delta += fallback;
      }
    }

    addImpact('factor_caffeine_late', cutCaffeine, 4.5);
    addImpact('factor_screen_before_bed', cutScreens, 5.0);
    addImpact('factor_exercise', addExercise, 4.0);
    addImpact('room_temp_cool', coolRoom, 3.0);
    addImpact('factor_wind_down', addWindDown, 3.5);

    final projectedScore = math.min(100, (baseScore + delta).round());
    final baseDuration =
        metrics.avgDurationMins > 0 ? metrics.avgDurationMins : 420;
    return SimulationResult(
      baseScore: baseScore,
      projectedScore: projectedScore,
      scoreGain: math.max(0, projectedScore - baseScore),
      projectedDurationMins: math.min(600, baseDuration + extraSleepMins),
      newDebtMins: math.max(0, metrics.sleepDebt7dMins - extraSleepMins * 7),
    );
  }
}
