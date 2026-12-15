import 'package:material_ui/material_ui.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/pill_badge.dart';
import '../../data/models/suggestion_item.dart';

class SuggestionCardWidget extends StatelessWidget {
  final SuggestionItem suggestion;
  final bool compact;
  final Future<void> Function(String status)? onAction;

  const SuggestionCardWidget({
    super.key,
    required this.suggestion,
    this.compact = false,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    final prioTone = suggestion.priority == 'high'
        ? PillTone.rose
        : suggestion.priority == 'medium'
            ? PillTone.amber
            : PillTone.teal;

    final accentColor = suggestion.priority == 'high'
        ? AppColors.rose
        : suggestion.priority == 'medium'
            ? AppColors.amber
            : AppColors.teal;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.bgBase.withValues(alpha: 0.72),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: accentColor.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                suggestion.title,
                style:
                    const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
              ),
              PillBadge(
                  text: suggestion.priority.toUpperCase(), tone: prioTone),
              PillBadge(text: suggestion.category, tone: PillTone.indigo),
              if (suggestion.status == 'adopted')
                const PillBadge(text: 'In Routine', tone: PillTone.indigo)
              else if (suggestion.status == 'completed')
                const PillBadge(text: 'Completed', tone: PillTone.teal),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            suggestion.reason,
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 13),
          ),
          if (!compact && suggestion.actions.isNotEmpty) ...[
            const SizedBox(height: 8),
            ...suggestion.actions.map(
              (a) => Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Text('• $a',
                    style: const TextStyle(
                        color: AppColors.textSecondary, fontSize: 12.5)),
              ),
            ),
          ],
          const SizedBox(height: 10),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 8,
            children: [
              Text(
                'Estimated gain: ${suggestion.impactEstimate}',
                style: const TextStyle(
                    color: AppColors.textMuted,
                    fontSize: 12,
                    fontWeight: FontWeight.w600),
              ),
              if (onAction != null)
                Wrap(
                  spacing: 6,
                  children: [
                    if (suggestion.status != 'adopted')
                      OutlinedButton(
                        onPressed: () => onAction!('adopted'),
                        child: const Text('Adopt Habit'),
                      ),
                    if (suggestion.status != 'completed')
                      TextButton(
                        onPressed: () => onAction!('completed'),
                        child: const Text('Done'),
                      ),
                    if (suggestion.status != 'dismissed')
                      TextButton(
                        onPressed: () => onAction!('dismissed'),
                        child: const Text('Dismiss',
                            style: TextStyle(color: AppColors.textMuted)),
                      ),
                  ],
                ),
            ],
          ),
        ],
      ),
    );
  }
}
