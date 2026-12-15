import 'package:material_ui/material_ui.dart';
import '../../core/constants/app_colors.dart';
import '../../core/services/sleep_analyzer.dart';
import '../../core/widgets/glass_card.dart';

class CyclePlannerWidget extends StatefulWidget {
  final String initialWakeTime;
  final int initialLatency;

  const CyclePlannerWidget({
    super.key,
    required this.initialWakeTime,
    required this.initialLatency,
  });

  @override
  State<CyclePlannerWidget> createState() => _CyclePlannerWidgetState();
}

class _CyclePlannerWidgetState extends State<CyclePlannerWidget> {
  late String _wakeTime;
  late TextEditingController _latencyCtrl;
  bool _touched = false;

  @override
  void initState() {
    super.initState();
    _wakeTime = widget.initialWakeTime;
    _latencyCtrl = TextEditingController(text: '${widget.initialLatency}');
  }

  @override
  void didUpdateWidget(covariant CyclePlannerWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_touched) {
      _wakeTime = widget.initialWakeTime;
      _latencyCtrl.text = '${widget.initialLatency}';
    }
  }

  @override
  void dispose() {
    _latencyCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickWakeTime() async {
    final parts = _wakeTime.split(':');
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(
        hour: int.tryParse(parts[0]) ?? 7,
        minute: int.tryParse(parts[1]) ?? 0,
      ),
    );
    if (picked == null) return;
    setState(() {
      _touched = true;
      _wakeTime =
          '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    });
  }

  @override
  Widget build(BuildContext context) {
    final latency = (int.tryParse(_latencyCtrl.text) ?? 15).clamp(0, 90);
    final windows = SleepAnalyzer.computeSleepCycles(
      targetWakeTime: _wakeTime,
      latencyMins: latency,
    );

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('90-Minute Sleep Cycle Planner',
              style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          const Text(
            'Find optimal bedtimes to wake between cycles without grogginess',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _pickWakeTime,
                  icon: const Icon(Icons.alarm, size: 16),
                  label: Text('Wake: $_wakeTime'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _latencyCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Fall-Asleep (min)',
                  ),
                  onChanged: (_) => setState(() => _touched = true),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          ...windows.map((w) {
            final isOptimal = w.cycles == 5;
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: isOptimal
                    ? AppColors.indigoStrong.withValues(alpha: 0.16)
                    : AppColors.bgBase.withValues(alpha: 0.6),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isOptimal
                      ? AppColors.indigo.withValues(alpha: 0.55)
                      : AppColors.borderSubtle,
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(w.label,
                            style: const TextStyle(
                                fontWeight: FontWeight.w700, fontSize: 13.5)),
                        Text(
                          '${w.cycles} cycles • ${w.sleepHours}h sleep (asleep by ${w.fallAsleepBy})',
                          style: const TextStyle(
                              color: AppColors.textSecondary, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                  Text(
                    w.recommendedBedtime,
                    style: TextStyle(
                      color: isOptimal ? AppColors.teal : AppColors.textPrimary,
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            );
          }),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppColors.amber.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.amber.withValues(alpha: 0.3)),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('☀ Afternoon Nap Coach',
                    style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: AppColors.amber,
                        fontSize: 13)),
                SizedBox(height: 4),
                Text(
                  'Take either a 20-min Power Nap (light sleep refresh) or a full 90-min Cycle Nap before 15:00 so nighttime sleep pressure stays intact.',
                  style: TextStyle(
                      color: AppColors.textSecondary, fontSize: 12.5),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
