import 'package:material_ui/material_ui.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../core/widgets/sleep_charts.dart';
import '../../shared/providers/app_providers.dart';
import '../sleep_cycles/cycle_planner_widget.dart';

class AnalyticsPage extends StatelessWidget {
  final DashboardBundle data;

  const AnalyticsPage({super.key, required this.data});

  @override
  Widget build(BuildContext context) {
    final twoCol = MediaQuery.sizeOf(context).width >= 900;

    final archCard = GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Estimated Sleep Architecture',
              style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          const Text(
            'Deep, REM, and Light sleep proportions estimated from your logs',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 14),
          SleepArchitectureChart(logs: data.logs),
        ],
      ),
    );

    final consistencyCard = GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Bedtime & Wake Consistency',
              style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          const Text(
            'Sleep window stability across days against your target lines',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 14),
          ConsistencyChart(
            logs: data.logs,
            targetBedtime: data.user.targetBedtime,
            targetWaketime: data.user.targetWaketime,
          ),
        ],
      ),
    );

    final corrCard = GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Personal Habit Impact Matrix',
              style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          const Text(
            'Measured Sleep Score & duration change when each factor is present',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 14),
          if (data.correlations.isEmpty)
            const Text(
              'Log at least 3–5 nights with varied evening factors to compute personal habit correlations.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
            )
          else
            ...data.correlations.map((c) {
              final pos = c.scoreDelta >= 0;
              final frac = (c.scoreDelta.abs() / 20.0).clamp(0.08, 1.0);
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${c.label} (${c.occurrences}/${c.totalLogs} nights)',
                            style: const TextStyle(
                                fontWeight: FontWeight.w600, fontSize: 13),
                          ),
                        ),
                        PillBadge(
                          text:
                              '${pos ? '+' : ''}${c.scoreDelta} score pts',
                          tone: pos ? PillTone.teal : PillTone.rose,
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    LinearProgressIndicator(
                      value: frac,
                      minHeight: 6,
                      borderRadius: BorderRadius.circular(99),
                      color: pos ? AppColors.teal : AppColors.rose,
                      backgroundColor: AppColors.borderSubtle,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Duration impact: ${c.durationDeltaMins >= 0 ? '+' : ''}${c.durationDeltaMins}m • '
                      'Fall-asleep latency: ${c.latencyDeltaMins >= 0 ? '+' : ''}${c.latencyDeltaMins}m',
                      style: const TextStyle(
                          color: AppColors.textMuted, fontSize: 11.5),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );

    final cycleCard = CyclePlannerWidget(
      initialWakeTime: data.user.targetWaketime,
      initialLatency:
          data.metrics.avgLatencyMins > 0 ? data.metrics.avgLatencyMins : 15,
    );

    if (twoCol) {
      return Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: archCard),
              const SizedBox(width: 16),
              Expanded(child: consistencyCard),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: corrCard),
              const SizedBox(width: 16),
              Expanded(child: cycleCard),
            ],
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        archCard,
        const SizedBox(height: 14),
        consistencyCard,
        const SizedBox(height: 14),
        corrCard,
        const SizedBox(height: 14),
        cycleCard,
      ],
    );
  }
}
