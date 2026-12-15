import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../data/models/routine_item.dart';
import '../../shared/providers/app_providers.dart';

class MiniRoutineSection extends ConsumerWidget {
  final String uid;
  final RoutineState routine;

  const MiniRoutineSection({
    super.key,
    required this.uid,
    required this.routine,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final doneCount = routine.items.where((i) => i.completedToday).length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Expanded(
              child: Text("Tonight's Wind-Down",
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
            ),
            const SizedBox(width: 8),
            Text('$doneCount/${routine.items.length} done tonight',
                style:
                    const TextStyle(color: AppColors.textMuted, fontSize: 12)),
          ],
        ),
        const SizedBox(height: 10),
        if (routine.items.isEmpty)
          const Text('No wind-down habits configured yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5))
        else
          ...routine.items.take(4).map(
                (item) => _RoutineRow(
                  item: item,
                  onToggle: () => ref
                      .read(sleepRepositoryProvider)
                      .toggleRoutineItem(uid, item.id),
                ),
              ),
      ],
    );
  }
}

class FullRoutineSection extends ConsumerStatefulWidget {
  final String uid;
  final RoutineState routine;

  const FullRoutineSection({
    super.key,
    required this.uid,
    required this.routine,
  });

  @override
  ConsumerState<FullRoutineSection> createState() => _FullRoutineSectionState();
}

class _FullRoutineSectionState extends ConsumerState<FullRoutineSection> {
  final _titleCtrl = TextEditingController();
  final _minsCtrl = TextEditingController(text: '30');

  @override
  void dispose() {
    _titleCtrl.dispose();
    _minsCtrl.dispose();
    super.dispose();
  }

  Future<void> _add() async {
    final title = _titleCtrl.text.trim();
    if (title.isEmpty) return;
    final mins = int.tryParse(_minsCtrl.text) ?? 30;
    await ref.read(sleepRepositoryProvider).addRoutineItem(
          widget.uid,
          title: title,
          minutesBeforeBed: mins,
        );
    _titleCtrl.clear();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Wind-down habit added')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '7-day adherence: ${widget.routine.weeklyAdherencePct}%',
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
        ),
        const SizedBox(height: 12),
        if (widget.routine.items.isEmpty)
          const Text('Add a nightly habit below to build consistency.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13))
        else
          ...widget.routine.items.map(
            (item) => _RoutineRow(
              item: item,
              showTiming: true,
              onToggle: () => ref
                  .read(sleepRepositoryProvider)
                  .toggleRoutineItem(widget.uid, item.id),
              onDelete: () => ref
                  .read(sleepRepositoryProvider)
                  .deleteRoutineItem(widget.uid, item.id),
            ),
          ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _titleCtrl,
                decoration: const InputDecoration(
                  hintText: 'Add wind-down habit (e.g. Read 15 mins)',
                ),
                onSubmitted: (_) => _add(),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              width: 72,
              child: TextField(
                controller: _minsCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Min'),
              ),
            ),
            const SizedBox(width: 8),
            ElevatedButton(onPressed: _add, child: const Text('Add')),
          ],
        ),
      ],
    );
  }
}

class _RoutineRow extends StatelessWidget {
  final RoutineItem item;
  final bool showTiming;
  final VoidCallback onToggle;
  final VoidCallback? onDelete;

  const _RoutineRow({
    required this.item,
    this.showTiming = false,
    required this.onToggle,
    this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: onToggle,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.bgBase.withValues(alpha: 0.6),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: item.completedToday
                  ? AppColors.teal.withValues(alpha: 0.4)
                  : AppColors.borderSubtle,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 22,
                height: 22,
                decoration: BoxDecoration(
                  color: item.completedToday
                      ? AppColors.teal
                      : Colors.transparent,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(
                    color: item.completedToday
                        ? AppColors.teal
                        : AppColors.textMuted,
                    width: 1.5,
                  ),
                ),
                child: item.completedToday
                    ? const Icon(Icons.check, size: 15, color: AppColors.bgDeep)
                    : null,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title,
                      style: TextStyle(
                        fontSize: 13.5,
                        color: item.completedToday
                            ? AppColors.textMuted
                            : AppColors.textPrimary,
                        decoration: item.completedToday
                            ? TextDecoration.lineThrough
                            : null,
                      ),
                    ),
                    if (showTiming)
                      Text(
                        '${item.minutesBeforeBed}m before bed • ${item.category}',
                        style: const TextStyle(
                            color: AppColors.textMuted, fontSize: 11.5),
                      ),
                  ],
                ),
              ),
              if (onDelete != null)
                IconButton(
                  onPressed: onDelete,
                  icon: const Icon(Icons.close,
                      size: 16, color: AppColors.textMuted),
                  tooltip: 'Remove',
                ),
            ],
          ),
        ),
      ),
    );
  }
}
