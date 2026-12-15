import 'sleep_log.dart';

class SleepArchitectureAvg {
  final double deepPct;
  final double remPct;
  final double lightPct;

  const SleepArchitectureAvg({
    required this.deepPct,
    required this.remPct,
    required this.lightPct,
  });
}

class SleepCycleWindow {
  final int cycles;
  final double sleepHours;
  final int sleepMins;
  final String recommendedBedtime;
  final String fallAsleepBy;
  final String label;

  const SleepCycleWindow({
    required this.cycles,
    required this.sleepHours,
    required this.sleepMins,
    required this.recommendedBedtime,
    required this.fallAsleepBy,
    required this.label,
  });
}

class FactorCorrelation {
  final String key;
  final String label;
  final int occurrences;
  final int totalLogs;
  final double scoreDelta;
  final int durationDeltaMins;
  final int latencyDeltaMins;
  final String impactDirection;

  const FactorCorrelation({
    required this.key,
    required this.label,
    required this.occurrences,
    required this.totalLogs,
    required this.scoreDelta,
    required this.durationDeltaMins,
    required this.latencyDeltaMins,
    required this.impactDirection,
  });
}

class HypnogramSegment {
  final String stage; // Awake, REM, Light, Deep
  final double startOffset;
  final double endOffset;
  final int durationMins;
  final String startTime;
  final String endTime;

  const HypnogramSegment({
    required this.stage,
    required this.startOffset,
    required this.endOffset,
    required this.durationMins,
    required this.startTime,
    required this.endTime,
  });
}

class CircadianAnchor {
  final String id;
  final String label;
  final String time;
  final int minutes;
  final int colorValue;
  final String desc;

  const CircadianAnchor({
    required this.id,
    required this.label,
    required this.time,
    required this.minutes,
    required this.colorValue,
    required this.desc,
  });
}

class RecoveryStep {
  final String dayLabel;
  final String recommendedBedtime;
  final int extraMins;

  const RecoveryStep({
    required this.dayLabel,
    required this.recommendedBedtime,
    required this.extraMins,
  });
}

class SleepBadge {
  final String id;
  final String name;
  final String icon;
  final bool unlocked;
  final String detail;

  const SleepBadge({
    required this.id,
    required this.name,
    required this.icon,
    required this.unlocked,
    required this.detail,
  });
}

class RecoveryPlan {
  final int debtMins;
  final int extraPerNight;
  final int daysNeeded;
  final List<RecoveryStep> schedule;
  final int streak;
  final List<SleepBadge> badges;
  final String powerNapWindow;

  const RecoveryPlan({
    required this.debtMins,
    required this.extraPerNight,
    required this.daysNeeded,
    required this.schedule,
    required this.streak,
    required this.badges,
    this.powerNapWindow = '13:30 – 14:30 (20 min max)',
  });
}

class DashboardMetrics {
  final int totalLogs;
  final SleepLog? latestLog;
  final int avgScore;
  final int avgDurationMins;
  final double avgEfficiency;
  final int avgLatencyMins;
  final double avgRestfulness;
  final int consistencyPct;
  final int bedtimeStdDevMins;
  final int waketimeStdDevMins;
  final int sleepDebt7dMins;
  final int socialJetlagMins;
  final String avgBedtime;
  final String avgWaketime;
  final SleepArchitectureAvg architectureAvg;
  final double scoreTrendDelta;
  final List<SleepCycleWindow> cycleWindows;

  const DashboardMetrics({
    required this.totalLogs,
    required this.latestLog,
    required this.avgScore,
    required this.avgDurationMins,
    required this.avgEfficiency,
    required this.avgLatencyMins,
    required this.avgRestfulness,
    required this.consistencyPct,
    required this.bedtimeStdDevMins,
    required this.waketimeStdDevMins,
    required this.sleepDebt7dMins,
    required this.socialJetlagMins,
    required this.avgBedtime,
    required this.avgWaketime,
    required this.architectureAvg,
    required this.scoreTrendDelta,
    required this.cycleWindows,
  });
}

class SimulationResult {
  final int baseScore;
  final int projectedScore;
  final int scoreGain;
  final int projectedDurationMins;
  final int newDebtMins;

  const SimulationResult({
    required this.baseScore,
    required this.projectedScore,
    required this.scoreGain,
    required this.projectedDurationMins,
    required this.newDebtMins,
  });
}
