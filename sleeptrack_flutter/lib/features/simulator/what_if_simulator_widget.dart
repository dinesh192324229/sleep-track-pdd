import 'package:material_ui/material_ui.dart';
import '../../core/constants/app_colors.dart';
import '../../core/services/sleep_analyzer.dart';
import '../../core/utils/time_utils.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../data/models/sleep_metrics.dart';

class WhatIfSimulatorWidget extends StatefulWidget {
  final DashboardMetrics metrics;
  final List<FactorCorrelation> correlations;

  const WhatIfSimulatorWidget({
    super.key,
    required this.metrics,
    required this.correlations,
  });

  @override
  State<WhatIfSimulatorWidget> createState() => _WhatIfSimulatorWidgetState();
}

class _WhatIfSimulatorWidgetState extends State<WhatIfSimulatorWidget> {
  int _extraSleepMins = 30;
  bool _cutCaffeine = true;
  bool _cutScreens = true;
  bool _addExercise = false;
  bool _coolRoom = true;
  bool _addWindDown = false;

  @override
  Widget build(BuildContext context) {
    final res = SleepAnalyzer.simulate(
      metrics: widget.metrics,
      correlations: widget.correlations,
      extraSleepMins: _extraSleepMins,
      cutCaffeine: _cutCaffeine,
      cutScreens: _cutScreens,
      addExercise: _addExercise,
      coolRoom: _coolRoom,
      addWindDown: _addWindDown,
    );

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 10,
            children: [
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('⚡ "What-If" Sleep Improvement Simulator',
                      style: TextStyle(
                          fontSize: 17, fontWeight: FontWeight.w700)),
                  SizedBox(height: 2),
                  Text(
                    'Toggle habit changes to preview your projected Sleep Score & weekly debt payoff',
                    style: TextStyle(
                        color: AppColors.textSecondary, fontSize: 12.5),
                  ),
                ],
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Projected Score: ',
                      style: TextStyle(
                          color: AppColors.textSecondary, fontSize: 12.5)),
                  Text('${res.projectedScore}/100',
                      style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: AppColors.teal)),
                  const SizedBox(width: 8),
                  PillBadge(
                      text: '+${res.scoreGain} pts', tone: PillTone.teal),
                ],
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            'Extra Sleep Per Night: +$_extraSleepMins min',
            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
          ),
          Slider(
            value: _extraSleepMins.toDouble(),
            min: 0,
            max: 90,
            divisions: 6,
            activeColor: AppColors.teal,
            label: '+$_extraSleepMins min',
            onChanged: (v) => setState(() => _extraSleepMins = v.round()),
          ),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              FilterChip(
                label: const Text('☕ Cut Caffeine >2 PM'),
                selected: _cutCaffeine,
                onSelected: (v) => setState(() => _cutCaffeine = v),
              ),
              FilterChip(
                label: const Text('📱 45m Digital Sunset'),
                selected: _cutScreens,
                onSelected: (v) => setState(() => _cutScreens = v),
              ),
              FilterChip(
                label: const Text('🏃 Daytime Exercise'),
                selected: _addExercise,
                onSelected: (v) => setState(() => _addExercise = v),
              ),
              FilterChip(
                label: const Text('❄ Cool Room (18°C)'),
                selected: _coolRoom,
                onSelected: (v) => setState(() => _coolRoom = v),
              ),
              FilterChip(
                label: const Text('🧘 Wind-Down Routine'),
                selected: _addWindDown,
                onSelected: (v) => setState(() => _addWindDown = v),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: StatBox(
                  label: 'Projected Avg Duration',
                  value: formatDurationMins(res.projectedDurationMins),
                  valueColor: AppColors.indigo,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: StatBox(
                  label: 'Projected 7-Day Debt',
                  value: formatDurationMins(res.newDebtMins),
                  valueColor: AppColors.teal,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
