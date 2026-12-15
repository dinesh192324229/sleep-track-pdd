import 'dart:async';
import 'package:material_ui/material_ui.dart';
import '../../core/constants/app_colors.dart';
import '../../core/widgets/glass_card.dart';

class BreathingWidget extends StatefulWidget {
  const BreathingWidget({super.key});

  @override
  State<BreathingWidget> createState() => _BreathingWidgetState();
}

class _BreathingWidgetState extends State<BreathingWidget> {
  static const _phases = [
    (name: 'Inhale', secs: 4, scale: 1.18, color: AppColors.teal),
    (name: 'Hold', secs: 7, scale: 1.18, color: AppColors.indigo),
    (name: 'Exhale', secs: 8, scale: 0.88, color: AppColors.violet),
  ];

  Timer? _timer;
  bool _running = false;
  int _phaseIdx = 0;
  int _remaining = 4;
  int _cycles = 0;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _toggle() {
    if (_running) {
      _timer?.cancel();
      setState(() {
        _running = false;
        _phaseIdx = 0;
        _remaining = 4;
      });
      return;
    }

    setState(() {
      _running = true;
      _phaseIdx = 0;
      _remaining = _phases[0].secs;
    });

    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() {
        _remaining -= 1;
        if (_remaining <= 0) {
          _phaseIdx += 1;
          if (_phaseIdx >= _phases.length) {
            _phaseIdx = 0;
            _cycles += 1;
          }
          _remaining = _phases[_phaseIdx].secs;
        }
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final current = _phases[_phaseIdx];
    final orbColor = _running ? current.color : AppColors.indigo;
    final targetScale = _running ? current.scale : 1.0;

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('4-7-8 Guided Sleep Breathing',
              style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          const Text(
            'Calms nervous system & lowers sleep latency',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 22),
          Center(
            child: AnimatedScale(
              scale: targetScale,
              duration: Duration(
                seconds: _running && current.name != 'Hold' ? current.secs : 1,
              ),
              curve: Curves.easeInOut,
              child: Container(
                width: 138,
                height: 138,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      orbColor.withValues(alpha: 0.45),
                      orbColor.withValues(alpha: 0.10),
                    ],
                  ),
                  border: Border.all(color: orbColor, width: 2.2),
                  boxShadow: [
                    BoxShadow(
                      color: orbColor.withValues(alpha: 0.3),
                      blurRadius: 28,
                    ),
                  ],
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      _running ? current.name : 'Ready',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      _running ? '$_remaining' : '4·7·8',
                      style: TextStyle(
                        color: orbColor,
                        fontWeight: FontWeight.w800,
                        fontSize: 26,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              ElevatedButton(
                onPressed: _toggle,
                child: Text(
                    _running ? 'Stop Session' : 'Start 4-7-8 Session'),
              ),
              Text(
                '$_cycles cycle${_cycles == 1 ? '' : 's'} completed',
                style: const TextStyle(
                    color: AppColors.textSecondary, fontSize: 12.5),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
