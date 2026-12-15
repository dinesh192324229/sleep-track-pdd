import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/glass_card.dart';
import '../../shared/providers/app_providers.dart';

class ProfilePage extends ConsumerStatefulWidget {
  final DashboardBundle data;

  const ProfilePage({super.key, required this.data});

  @override
  ConsumerState<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends ConsumerState<ProfilePage> {
  late TextEditingController _nameCtrl;
  late TextEditingController _durationCtrl;
  late String _chronotype;
  late String _bedtime;
  late String _waketime;
  late String _caffeine;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _syncFromUser();
  }

  void _syncFromUser() {
    final u = widget.data.user;
    _nameCtrl = TextEditingController(text: u.name);
    _durationCtrl = TextEditingController(
        text: (u.targetDurationMins / 60.0).toStringAsFixed(1));
    _chronotype = u.chronotype;
    _bedtime = u.targetBedtime;
    _waketime = u.targetWaketime;
    _caffeine = u.caffeineCutoff;
  }

  @override
  void didUpdateWidget(covariant ProfilePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.data.user.id != widget.data.user.id) {
      _nameCtrl.text = widget.data.user.name;
      _durationCtrl.text =
          (widget.data.user.targetDurationMins / 60.0).toStringAsFixed(1);
      _chronotype = widget.data.user.chronotype;
      _bedtime = widget.data.user.targetBedtime;
      _waketime = widget.data.user.targetWaketime;
      _caffeine = widget.data.user.caffeineCutoff;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _durationCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickTime(String current, ValueChanged<String> onPicked) async {
    final parts = current.split(':');
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(
        hour: int.tryParse(parts[0]) ?? 23,
        minute: int.tryParse(parts[1]) ?? 0,
      ),
    );
    if (picked == null) return;
    onPicked(
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}');
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      final hours = double.tryParse(_durationCtrl.text) ?? 8.0;
      await ref.read(sleepRepositoryProvider).updateProfile(
            widget.data.user.id,
            name: _nameCtrl.text,
            chronotype: _chronotype,
            targetDurationMins: (hours.clamp(4.0, 12.0) * 60).round(),
            targetBedtime: _bedtime,
            targetWaketime: _waketime,
            caffeineCutoff: _caffeine,
            currentProfile: widget.data.user,
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content:
                  Text('Sleep goals updated & historical scores recalculated')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final twoCol = MediaQuery.sizeOf(context).width >= 880;
    final formCard = GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Sleep Goals & Chronotype',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          const Text(
            'Updating your goals automatically recalculates historical sleep scores & syncs across Android and Web',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _nameCtrl,
            decoration: const InputDecoration(labelText: 'Display Name'),
          ),
          const SizedBox(height: 12),
          TextField(
            enabled: false,
            controller: TextEditingController(text: widget.data.user.email),
            decoration: const InputDecoration(labelText: 'Email Address'),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _chronotype,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Chronotype'),
                  items: const [
                    DropdownMenuItem(
                        value: 'early', child: Text('Early Bird (Lark)')),
                    DropdownMenuItem(
                        value: 'intermediate', child: Text('Intermediate')),
                    DropdownMenuItem(value: 'owl', child: Text('Night Owl')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _chronotype = v);
                  },
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: TextField(
                  controller: _durationCtrl,
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                  decoration:
                      const InputDecoration(labelText: 'Target Sleep (hours)'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              OutlinedButton.icon(
                onPressed: () =>
                    _pickTime(_bedtime, (v) => setState(() => _bedtime = v)),
                icon: const Icon(Icons.bedtime_outlined, size: 16),
                label: Text('Target Bedtime: $_bedtime'),
              ),
              OutlinedButton.icon(
                onPressed: () =>
                    _pickTime(_waketime, (v) => setState(() => _waketime = v)),
                icon: const Icon(Icons.wb_sunny_outlined, size: 16),
                label: Text('Target Wake: $_waketime'),
              ),
              OutlinedButton.icon(
                onPressed: () =>
                    _pickTime(_caffeine, (v) => setState(() => _caffeine = v)),
                icon: const Icon(Icons.coffee_outlined, size: 16),
                label: Text('Caffeine Cutoff: $_caffeine'),
              ),
            ],
          ),
          const SizedBox(height: 18),
          ElevatedButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Save Sleep Goals'),
          ),
        ],
      ),
    );

    final guideCard = GlassCard(
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('How SleepTrack Scores Your Night',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          SizedBox(height: 2),
          Text('Transparent 100-point scoring model',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5)),
          SizedBox(height: 14),
          _GuideRow(
              title: 'Duration Adequacy (40 pts)',
              desc: 'Actual sleep vs personal duration goal (95%–112% = full 40 pts).'),
          _GuideRow(
              title: 'Sleep Efficiency (25 pts)',
              desc: 'Percentage of time in bed spent asleep (scales to 93%+).'),
          _GuideRow(
              title: 'Restfulness (20 pts)',
              desc: 'Morning 1–5 self-rated refreshment score.'),
          _GuideRow(
              title: 'Continuity & Alignment (15 pts)',
              desc: 'Penalizes onset latency >30m, awakenings, and bedtime drift >45m.'),
        ],
      ),
    );

    if (twoCol) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(flex: 6, child: formCard),
          const SizedBox(width: 16),
          Expanded(flex: 5, child: guideCard),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [formCard, const SizedBox(height: 14), guideCard],
    );
  }
}

class _GuideRow extends StatelessWidget {
  final String title;
  final String desc;

  const _GuideRow({required this.title, required this.desc});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title,
              style:
                  const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
          const SizedBox(height: 2),
          Text(desc,
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 12.5)),
        ],
      ),
    );
  }
}
