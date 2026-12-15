import 'sleep_log.dart';
import 'sleep_metrics.dart';
import 'suggestion_item.dart';
import 'user_profile.dart';

class AdminSummary {
  final int totalUsers;
  final int activeUsers7d;
  final int totalLogs;
  final int platformAvgScore;
  final int atRiskCount;

  const AdminSummary({
    required this.totalUsers,
    required this.activeUsers7d,
    required this.totalLogs,
    required this.platformAvgScore,
    required this.atRiskCount,
  });
}

class AdminTrackedUser {
  final String id;
  final String name;
  final String email;
  final String chronotype;
  final int targetDurationMins;
  final int totalLogs;
  final String? latestSleepDate;
  final int avgScore;
  final int avgDurationMins;
  final double avgEfficiency;
  final int consistencyPct;
  final int sleepDebt7dMins;
  final String status; // At Risk, Monitor, Optimal, No Data
  final String topIssue;

  const AdminTrackedUser({
    required this.id,
    required this.name,
    required this.email,
    required this.chronotype,
    required this.targetDurationMins,
    required this.totalLogs,
    required this.latestSleepDate,
    required this.avgScore,
    required this.avgDurationMins,
    required this.avgEfficiency,
    required this.consistencyPct,
    required this.sleepDebt7dMins,
    required this.status,
    required this.topIssue,
  });
}

class AdminOverview {
  final UserProfile admin;
  final AdminSummary summary;
  final List<AdminTrackedUser> users;

  const AdminOverview({
    required this.admin,
    required this.summary,
    required this.users,
  });
}

class AdminUserDetail {
  final UserProfile user;
  final DashboardMetrics metrics;
  final List<FactorCorrelation> correlations;
  final List<SuggestionItem> suggestions;
  final List<HypnogramSegment> hypnogram;
  final List<SleepLog> logs;

  const AdminUserDetail({
    required this.user,
    required this.metrics,
    required this.correlations,
    required this.suggestions,
    required this.hypnogram,
    required this.logs,
  });
}
