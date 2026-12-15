import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import '../constants/app_colors.dart';

class AuroraBackground extends StatelessWidget {
  final Widget child;

  const AuroraBackground({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Container(color: AppColors.bgDeep),
        Positioned(
          top: -160,
          left: -120,
          child: _GlowOrb(
            size: 480,
            color: AppColors.indigoStrong.withValues(alpha: 0.22),
          ),
        ),
        Positioned(
          bottom: -150,
          right: -100,
          child: _GlowOrb(
            size: 440,
            color: AppColors.teal.withValues(alpha: 0.18),
          ),
        ),
        Positioned(
          top: 260,
          left: 240,
          child: _GlowOrb(
            size: 340,
            color: AppColors.violet.withValues(alpha: 0.12),
          ),
        ),
        Positioned.fill(
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 60, sigmaY: 60),
            child: const SizedBox.expand(),
          ),
        ),
        child,
      ],
    );
  }
}

class _GlowOrb extends StatelessWidget {
  final double size;
  final Color color;

  const _GlowOrb({required this.size, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [color, color.withValues(alpha: 0)],
          stops: const [0.0, 0.72],
        ),
      ),
    );
  }
}
