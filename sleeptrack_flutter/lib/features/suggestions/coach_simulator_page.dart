import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/glass_card.dart';
import '../../shared/providers/app_providers.dart';
import '../breathing/breathing_widget.dart';
import '../routine/routine_widgets.dart';
import '../simulator/what_if_simulator_widget.dart';
import 'suggestion_card_widget.dart';

class CoachSimulatorPage extends ConsumerStatefulWidget {
  final DashboardBundle data;

  const CoachSimulatorPage({super.key, required this.data});

  @override
  ConsumerState<CoachSimulatorPage> createState() => _CoachSimulatorPageState();
}

class _CoachSimulatorPageState extends ConsumerState<CoachSimulatorPage> {
  String _filter = 'active';

  @override
  Widget build(BuildContext context) {
    final d = widget.data;
    final twoCol = MediaQuery.sizeOf(context).width >= 920;

    final filtered = d.suggestions.where((s) {
      if (_filter == 'active') return s.status == 'active';
      if (_filter == 'adopted') {
        return s.status == 'adopted' || s.status == 'completed';
      }
      return true;
    }).toList();

    final coachingCard = GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 10,
            runSpacing: 10,
            children: [
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Personalized Sleep Coaching',
                      style: TextStyle(
                          fontSize: 16.5, fontWeight: FontWeight.w700)),
                  Text(
                    'Evidence-based actions grounded in your logs & correlations',
                    style: TextStyle(
                        color: AppColors.textSecondary, fontSize: 12.5),
                  ),
                ],
              ),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'active', label: Text('Active')),
                  ButtonSegment(value: 'adopted', label: Text('Adopted')),
                  ButtonSegment(value: 'all', label: Text('All')),
                ],
                selected: {_filter},
                onSelectionChanged: (s) => setState(() => _filter = s.first),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (filtered.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text('No suggestions in this view right now.',
                  style: TextStyle(color: AppColors.textSecondary)),
            )
          else
            ...filtered.map(
              (s) => SuggestionCardWidget(
                suggestion: s,
                onAction: (status) async {
                  await ref.read(sleepRepositoryProvider).setSuggestionStatus(
                        d.user.id,
                        key: s.key,
                        status: status,
                        routineSuggestion:
                            status == 'adopted' ? s.routineSuggestion : null,
                      );
                  if (context.mounted) {
                    final msg = status == 'adopted'
                        ? 'Added to your Wind-Down Routine!'
                        : status == 'completed'
                            ? 'Suggestion marked completed'
                            : 'Suggestion dismissed';
                    ScaffoldMessenger.of(context)
                        .showSnackBar(SnackBar(content: Text(msg)));
                  }
                },
              ),
            ),
        ],
      ),
    );

    final rightColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Evening Wind-Down Checklist',
                  style:
                      TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              FullRoutineSection(uid: d.user.id, routine: d.routine),
            ],
          ),
        ),
        const SizedBox(height: 14),
        const BreathingWidget(),
      ],
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        WhatIfSimulatorWidget(
          metrics: d.metrics,
          correlations: d.correlations,
        ),
        const SizedBox(height: 16),
        if (twoCol)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 6, child: coachingCard),
              const SizedBox(width: 16),
              Expanded(flex: 5, child: rightColumn),
            ],
          )
        else ...[
          coachingCard,
          const SizedBox(height: 14),
          rightColumn,
        ],
      ],
    );
  }
}
