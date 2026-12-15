import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/services/soundscape_service.dart';
import '../../core/services/soundscape_synthesizer.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';

class SoundscapePage extends ConsumerWidget {
  const SoundscapePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final soundState = ref.watch(soundscapeProvider);
    final ctrl = ref.read(soundscapeProvider.notifier);
    final wide = MediaQuery.sizeOf(context).width >= 820;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Wrap(
            spacing: 20,
            runSpacing: 16,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: SizedBox(
                  width: wide ? 210 : double.infinity,
                  height: 160,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image.asset(
                        'assets/images/soundscape-art.jpg',
                        fit: BoxFit.cover,
                      ),
                      Container(
                        color: AppColors.bgDeep.withValues(alpha: 0.35),
                      ),
                      if (soundState.playing)
                        const Center(
                          child: Icon(
                            Icons.graphic_eq,
                            size: 46,
                            color: AppColors.teal,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const PillBadge(
                      text: 'Procedural Audio Synthesizer',
                      tone: PillTone.indigo,
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Ambient Sleep Soundscape Studio',
                      style:
                          TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Blend procedural Pink Noise, Brown Noise, Ocean Surf, and 2.5 Hz Delta Harmonics to mask sudden nighttime sounds and ease into restorative deep sleep.',
                      style: TextStyle(
                          color: AppColors.textSecondary, fontSize: 13),
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 12,
                      runSpacing: 10,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        DropdownButton<int>(
                          value: soundState.fadeMinutes,
                          dropdownColor: AppColors.bgElevated,
                          items: const [
                            DropdownMenuItem(
                                value: 0, child: Text('Continuous Play')),
                            DropdownMenuItem(
                                value: 15, child: Text('Fade out in 15 min')),
                            DropdownMenuItem(
                                value: 30, child: Text('Fade out in 30 min')),
                            DropdownMenuItem(
                                value: 45, child: Text('Fade out in 45 min')),
                            DropdownMenuItem(
                                value: 60, child: Text('Fade out in 60 min')),
                          ],
                          onChanged: (v) {
                            if (v != null) ctrl.setFadeMinutes(v);
                          },
                        ),
                        ElevatedButton.icon(
                          onPressed: () =>
                              soundState.playing ? ctrl.stop() : ctrl.start(),
                          icon: Icon(
                              soundState.playing ? Icons.stop : Icons.play_arrow),
                          label: Text(soundState.playing
                              ? 'Stop Soundscape'
                              : 'Play Soundscape'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      soundState.statusText,
                      style: TextStyle(
                        color: soundState.error != null
                            ? AppColors.rose
                            : AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              LayoutBuilder(
                builder: (context, constraints) {
                  final cols = constraints.maxWidth >= 760 ? 2 : 1;
                  final channels = [
                    (
                      ch: SoundChannel.pink,
                      icon: '🌧',
                      title: 'Pink Noise',
                      desc: 'Balanced rain-like acoustic masking',
                      color: AppColors.sky,
                    ),
                    (
                      ch: SoundChannel.brown,
                      icon: '🌌',
                      title: 'Brown Noise',
                      desc: 'Deep, warm low-frequency rumble',
                      color: AppColors.amber,
                    ),
                    (
                      ch: SoundChannel.ocean,
                      icon: '🌊',
                      title: 'Ocean Surf',
                      desc: 'Slow rhythmic coastal wave swell',
                      color: AppColors.teal,
                    ),
                    (
                      ch: SoundChannel.delta,
                      icon: '〰',
                      title: 'Delta Harmonic (2.5 Hz)',
                      desc: 'Subtle binaural-inspired deep drone',
                      color: AppColors.violet,
                    ),
                  ];

                  if (cols == 2) {
                    return Column(
                      children: [
                        Row(
                          children: [
                            Expanded(
                                child: _ChannelTile(
                              icon: channels[0].icon,
                              title: channels[0].title,
                              desc: channels[0].desc,
                              color: channels[0].color,
                              value: soundState.volumes[channels[0].ch] ?? 0,
                              onChanged: (v) =>
                                  ctrl.setChannelVolume(channels[0].ch, v),
                            )),
                            const SizedBox(width: 14),
                            Expanded(
                                child: _ChannelTile(
                              icon: channels[1].icon,
                              title: channels[1].title,
                              desc: channels[1].desc,
                              color: channels[1].color,
                              value: soundState.volumes[channels[1].ch] ?? 0,
                              onChanged: (v) =>
                                  ctrl.setChannelVolume(channels[1].ch, v),
                            )),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                                child: _ChannelTile(
                              icon: channels[2].icon,
                              title: channels[2].title,
                              desc: channels[2].desc,
                              color: channels[2].color,
                              value: soundState.volumes[channels[2].ch] ?? 0,
                              onChanged: (v) =>
                                  ctrl.setChannelVolume(channels[2].ch, v),
                            )),
                            const SizedBox(width: 14),
                            Expanded(
                                child: _ChannelTile(
                              icon: channels[3].icon,
                              title: channels[3].title,
                              desc: channels[3].desc,
                              color: channels[3].color,
                              value: soundState.volumes[channels[3].ch] ?? 0,
                              onChanged: (v) =>
                                  ctrl.setChannelVolume(channels[3].ch, v),
                            )),
                          ],
                        ),
                      ],
                    );
                  }

                  return Column(
                    children: channels
                        .map(
                          (c) => Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: _ChannelTile(
                              icon: c.icon,
                              title: c.title,
                              desc: c.desc,
                              color: c.color,
                              value: soundState.volumes[c.ch] ?? 0,
                              onChanged: (v) => ctrl.setChannelVolume(c.ch, v),
                            ),
                          ),
                        )
                        .toList(),
                  );
                },
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  const Text('Quick Presets:',
                      style: TextStyle(
                          color: AppColors.textSecondary, fontSize: 13)),
                  _PresetBtn('Heavy Rain', () => ctrl.applyPreset('rain')),
                  _PresetBtn(
                      'Deep Brown Cabin', () => ctrl.applyPreset('cabin')),
                  _PresetBtn(
                      'Midnight Shore', () => ctrl.applyPreset('ocean')),
                  _PresetBtn('Delta Drift', () => ctrl.applyPreset('focus')),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ChannelTile extends StatelessWidget {
  final String icon;
  final String title;
  final String desc;
  final Color color;
  final int value;
  final ValueChanged<int> onChanged;

  const _ChannelTile({
    required this.icon,
    required this.title,
    required this.desc,
    required this.color,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.bgBase.withValues(alpha: 0.65),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(icon, style: const TextStyle(fontSize: 22)),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 14)),
                    Text(desc,
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 12)),
                  ],
                ),
              ),
              Text('$value%',
                  style: TextStyle(
                      color: color, fontWeight: FontWeight.w800, fontSize: 13)),
            ],
          ),
          Slider(
            value: value.toDouble(),
            min: 0,
            max: 100,
            activeColor: color,
            onChanged: (v) => onChanged(v.round()),
          ),
        ],
      ),
    );
  }
}

class _PresetBtn extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _PresetBtn(this.label, this.onTap);

  @override
  Widget build(BuildContext context) {
    return OutlinedButton(
      onPressed: onTap,
      child: Text(label),
    );
  }
}
