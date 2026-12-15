import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/utils/time_utils.dart';
import '../../data/models/sleep_log.dart';
import '../../data/models/user_profile.dart';
import '../../shared/providers/app_providers.dart';

Future<void> showSleepLogModal(
  BuildContext context,
  WidgetRef ref, {
  required UserProfile user,
  SleepLog? existing,
  SleepLogInput? draft,
}) {
  return showDialog<void>(
    context: context,
    barrierDismissible: true,
    builder: (ctx) => _SleepLogDialog(
      user: user,
      existing: existing,
      draft: draft,
    ),
  );
}

class _SleepLogDialog extends ConsumerStatefulWidget {
  final UserProfile user;
  final SleepLog? existing;
  final SleepLogInput? draft;

  const _SleepLogDialog({
    required this.user,
    this.existing,
    this.draft,
  });

  @override
  ConsumerState<_SleepLogDialog> createState() => _SleepLogDialogState();
}

class _SleepLogDialogState extends ConsumerState<_SleepLogDialog> {
  late String _sleepDate;
  late String _bedtime;
  late String _waketime;
  late TextEditingController _latencyCtrl;
  late TextEditingController _awakeningsCtrl;
  late TextEditingController _awakeMinsCtrl;
  late TextEditingController _notesCtrl;
  late int _restfulness;
  late String _mood;
  late String _roomTemp;
  late String _noiseLevel;
  late bool _caffeine;
  late bool _screens;
  late bool _exercise;
  late bool _lateMeal;
  late bool _alcohol;
  late bool _stress;
  late bool _windDown;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    final d = widget.draft;
    _sleepDate = e?.sleepDate ?? d?.sleepDate ?? todayIsoDate();
    _bedtime = e?.bedtime ?? d?.bedtime ?? widget.user.targetBedtime;
    _waketime = e?.waketime ?? d?.waketime ?? widget.user.targetWaketime;
    _latencyCtrl =
        TextEditingController(text: '${e?.latencyMins ?? d?.latencyMins ?? 15}');
    _awakeningsCtrl = TextEditingController(
        text: '${e?.awakeningsCount ?? d?.awakeningsCount ?? 0}');
    _awakeMinsCtrl =
        TextEditingController(text: '${e?.awakeMins ?? d?.awakeMins ?? 0}');
    _notesCtrl = TextEditingController(text: e?.notes ?? d?.notes ?? '');
    _restfulness = e?.restfulness ?? d?.restfulness ?? 4;
    _mood = e?.mood ?? d?.mood ?? 'refreshed';
    _roomTemp = e?.roomTemp ?? d?.roomTemp ?? 'cool';
    _noiseLevel = e?.noiseLevel ?? d?.noiseLevel ?? 'quiet';
    _caffeine = (e?.factorCaffeineLate == 1) || (d?.factorCaffeineLate ?? false);
    _screens =
        (e?.factorScreenBeforeBed == 1) || (d?.factorScreenBeforeBed ?? false);
    _exercise = (e?.factorExercise == 1) || (d?.factorExercise ?? false);
    _lateMeal = (e?.factorLateMeal == 1) || (d?.factorLateMeal ?? false);
    _alcohol = (e?.factorAlcohol == 1) || (d?.factorAlcohol ?? false);
    _stress = (e?.factorHighStress == 1) || (d?.factorHighStress ?? false);
    _windDown = (e?.factorWindDown == 1) || (d?.factorWindDown ?? false);
  }

  @override
  void dispose() {
    _latencyCtrl.dispose();
    _awakeningsCtrl.dispose();
    _awakeMinsCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final initial = DateTime.tryParse(_sleepDate) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2020),
      lastDate: DateTime.now().add(const Duration(days: 1)),
    );
    if (picked != null) {
      setState(() {
        _sleepDate = '${picked.year.toString().padLeft(4, '0')}-'
            '${picked.month.toString().padLeft(2, '0')}-'
            '${picked.day.toString().padLeft(2, '0')}';
      });
    }
  }

  Future<void> _pickTime(bool isBed) async {
    final cur = isBed ? _bedtime : _waketime;
    final parts = cur.split(':');
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(
        hour: int.tryParse(parts[0]) ?? 23,
        minute: int.tryParse(parts[1]) ?? 0,
      ),
    );
    if (picked == null) return;
    final fmt =
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    setState(() {
      if (isBed) {
        _bedtime = fmt;
      } else {
        _waketime = fmt;
      }
    });
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      final input = SleepLogInput(
        sleepDate: _sleepDate,
        bedtime: _bedtime,
        waketime: _waketime,
        latencyMins: int.tryParse(_latencyCtrl.text) ?? 15,
        awakeningsCount: int.tryParse(_awakeningsCtrl.text) ?? 0,
        awakeMins: int.tryParse(_awakeMinsCtrl.text) ?? 0,
        restfulness: _restfulness,
        mood: _mood,
        roomTemp: _roomTemp,
        noiseLevel: _noiseLevel,
        factorCaffeineLate: _caffeine,
        factorScreenBeforeBed: _screens,
        factorExercise: _exercise,
        factorLateMeal: _lateMeal,
        factorAlcohol: _alcohol,
        factorHighStress: _stress,
        factorWindDown: _windDown,
        notes: _notesCtrl.text,
      );
      final repo = ref.read(sleepRepositoryProvider);
      if (widget.existing != null) {
        await repo.updateLog(
          widget.user.id,
          widget.existing!.id,
          input,
          widget.user,
          widget.existing!.createdAt,
        );
      } else {
        await repo.createLog(widget.user.id, input, widget.user);
      }
      if (mounted) {
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(widget.existing != null
                ? 'Sleep log updated'
                : 'Sleep log saved & insights updated'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Save failed: $e')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final inBedMins = computeTimeInBedMinutes(_bedtime, _waketime);
    return Dialog(
      backgroundColor: AppColors.bgBase,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: AppColors.borderSubtle),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640, maxHeight: 740),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.existing != null
                              ? 'Edit Sleep Session'
                              : 'Log Sleep Session',
                          style: const TextStyle(
                              fontSize: 19, fontWeight: FontWeight.w800),
                        ),
                        const Text(
                          'Manual timing & habits • Sleep stages are estimated from your inputs',
                          style: TextStyle(
                              color: AppColors.textSecondary, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          OutlinedButton.icon(
                            onPressed: _pickDate,
                            icon: const Icon(Icons.calendar_today, size: 15),
                            label: Text('Night: $_sleepDate'),
                          ),
                          OutlinedButton.icon(
                            onPressed: () => _pickTime(true),
                            icon: const Icon(Icons.bedtime_outlined, size: 15),
                            label: Text('Bed: $_bedtime'),
                          ),
                          OutlinedButton.icon(
                            onPressed: () => _pickTime(false),
                            icon:
                                const Icon(Icons.wb_sunny_outlined, size: 15),
                            label: Text('Wake: $_waketime'),
                          ),
                          Chip(
                            label: Text(
                                'Time in bed: ${formatDurationMins(inBedMins)}'),
                            backgroundColor: AppColors.bgElevated,
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _latencyCtrl,
                              keyboardType: TextInputType.number,
                              decoration: const InputDecoration(
                                  labelText: 'Latency (min)'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextField(
                              controller: _awakeningsCtrl,
                              keyboardType: TextInputType.number,
                              decoration: const InputDecoration(
                                  labelText: 'Awakenings'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextField(
                              controller: _awakeMinsCtrl,
                              keyboardType: TextInputType.number,
                              decoration: const InputDecoration(
                                  labelText: 'Awake (min)'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      const Text('Restfulness (1–5)',
                          style: TextStyle(
                              color: AppColors.textSecondary, fontSize: 12.5)),
                      const SizedBox(height: 6),
                      Row(
                        children: List.generate(5, (i) {
                          final val = i + 1;
                          final active = _restfulness == val;
                          return Expanded(
                            child: Padding(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 3),
                              child: OutlinedButton(
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: active
                                      ? AppColors.indigoStrong
                                      : AppColors.bgCard,
                                  foregroundColor: active
                                      ? Colors.white
                                      : AppColors.textSecondary,
                                  padding:
                                      const EdgeInsets.symmetric(vertical: 10),
                                ),
                                onPressed: () =>
                                    setState(() => _restfulness = val),
                                child: Text('$val'),
                              ),
                            ),
                          );
                        }),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _mood,
                              isExpanded: true,
                              decoration:
                                  const InputDecoration(labelText: 'Mood'),
                              items: const [
                                DropdownMenuItem(
                                    value: 'energized',
                                    child: Text('Energized')),
                                DropdownMenuItem(
                                    value: 'refreshed',
                                    child: Text('Refreshed')),
                                DropdownMenuItem(
                                    value: 'okay', child: Text('Okay')),
                                DropdownMenuItem(
                                    value: 'tired', child: Text('Tired')),
                                DropdownMenuItem(
                                    value: 'groggy', child: Text('Groggy')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _mood = v);
                              },
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _roomTemp,
                              isExpanded: true,
                              decoration: const InputDecoration(
                                  labelText: 'Room Temp'),
                              items: const [
                                DropdownMenuItem(
                                    value: 'cool', child: Text('Cool (Ideal)')),
                                DropdownMenuItem(
                                    value: 'comfortable',
                                    child: Text('Comfortable')),
                                DropdownMenuItem(
                                    value: 'warm', child: Text('Warm')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _roomTemp = v);
                              },
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: DropdownButtonFormField<String>(
                              initialValue: _noiseLevel,
                              isExpanded: true,
                              decoration:
                                  const InputDecoration(labelText: 'Noise'),
                              items: const [
                                DropdownMenuItem(
                                    value: 'quiet', child: Text('Quiet')),
                                DropdownMenuItem(
                                    value: 'moderate',
                                    child: Text('Moderate')),
                                DropdownMenuItem(
                                    value: 'noisy', child: Text('Noisy')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _noiseLevel = v);
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      const Text('Pre-Sleep Lifestyle Factors',
                          style: TextStyle(
                              color: AppColors.textSecondary, fontSize: 12.5)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _factorChip('☕ Late Caffeine (>2 PM)', _caffeine,
                              (v) => setState(() => _caffeine = v)),
                          _factorChip('📱 Screens <1h', _screens,
                              (v) => setState(() => _screens = v)),
                          _factorChip('🏃 Daytime Exercise', _exercise,
                              (v) => setState(() => _exercise = v)),
                          _factorChip('🍽 Late Meal', _lateMeal,
                              (v) => setState(() => _lateMeal = v)),
                          _factorChip('🍷 Evening Alcohol', _alcohol,
                              (v) => setState(() => _alcohol = v)),
                          _factorChip('⚡ High Stress', _stress,
                              (v) => setState(() => _stress = v)),
                          _factorChip('🧘 Wind-Down Routine', _windDown,
                              (v) => setState(() => _windDown = v)),
                        ],
                      ),
                      const SizedBox(height: 14),
                      TextField(
                        controller: _notesCtrl,
                        maxLines: 2,
                        decoration: const InputDecoration(
                          labelText: 'Sleep Notes',
                          hintText: 'Dreams, disruptions, or anything notable...',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed:
                        _saving ? null : () => Navigator.of(context).pop(),
                    child: const Text('Cancel'),
                  ),
                  const SizedBox(width: 10),
                  ElevatedButton(
                    onPressed: _saving ? null : _save,
                    child: _saving
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Save Sleep Log'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _factorChip(
    String label,
    bool selected,
    ValueChanged<bool> onChanged,
  ) {
    return FilterChip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      selected: selected,
      onSelected: onChanged,
      selectedColor: AppColors.indigoStrong.withValues(alpha: 0.35),
      checkmarkColor: AppColors.teal,
    );
  }
}
