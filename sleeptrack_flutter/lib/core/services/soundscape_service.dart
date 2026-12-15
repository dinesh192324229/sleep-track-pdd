import 'dart:async';
import 'dart:typed_data';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'soundscape_synthesizer.dart';

class SoundscapeState {
  final bool playing;
  final int fadeMinutes;
  final int? remainingSeconds;
  final Map<SoundChannel, int> volumes;
  final String? error;

  const SoundscapeState({
    this.playing = false,
    this.fadeMinutes = 30,
    this.remainingSeconds,
    this.volumes = const {
      SoundChannel.pink: 45,
      SoundChannel.brown: 30,
      SoundChannel.ocean: 25,
      SoundChannel.delta: 15,
    },
    this.error,
  });

  String get statusText {
    if (error != null) return error!;
    if (playing && remainingSeconds != null) {
      final m = remainingSeconds! ~/ 60;
      final s = remainingSeconds! % 60;
      return 'Auto-fade in $m:${s.toString().padLeft(2, '0')}';
    }
    if (playing) return 'Playing continuously';
    return 'Stopped • Adjust layers below and press Play';
  }

  SoundscapeState copyWith({
    bool? playing,
    int? fadeMinutes,
    int? remainingSeconds,
    bool clearRemaining = false,
    Map<SoundChannel, int>? volumes,
    String? error,
    bool clearError = false,
  }) {
    return SoundscapeState(
      playing: playing ?? this.playing,
      fadeMinutes: fadeMinutes ?? this.fadeMinutes,
      remainingSeconds: clearRemaining
          ? null
          : (remainingSeconds ?? this.remainingSeconds),
      volumes: volumes ?? this.volumes,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

class SoundscapeController extends Notifier<SoundscapeState> {
  final Map<SoundChannel, AudioPlayer> _players = {};
  final Map<SoundChannel, Uint8List> _buffers = {};
  Timer? _tickTimer;
  double _masterScale = 1.0;

  @override
  SoundscapeState build() {
    ref.onDispose(() {
      _tickTimer?.cancel();
      for (final p in _players.values) {
        p.dispose();
      }
      _players.clear();
    });
    return const SoundscapeState();
  }

  Future<void> _ensureInitialized() async {
    if (_players.isNotEmpty) return;
    _buffers[SoundChannel.pink] = SoundscapeSynthesizer.buildPinkNoiseWav();
    _buffers[SoundChannel.brown] = SoundscapeSynthesizer.buildBrownNoiseWav();
    _buffers[SoundChannel.ocean] = SoundscapeSynthesizer.buildOceanSurfWav();
    _buffers[SoundChannel.delta] = SoundscapeSynthesizer.buildDeltaHarmonicWav();

    for (final ch in SoundChannel.values) {
      final player = AudioPlayer();
      await player.setReleaseMode(ReleaseMode.loop);
      _players[ch] = player;
    }
  }

  double _channelScale(SoundChannel ch) {
    return switch (ch) {
      SoundChannel.pink => 0.55,
      SoundChannel.brown => 0.70,
      SoundChannel.ocean => 0.80,
      SoundChannel.delta => 0.35,
    };
  }

  Future<void> _applyVolumes() async {
    for (final ch in SoundChannel.values) {
      final p = _players[ch];
      if (p == null) continue;
      final pct = (state.volumes[ch] ?? 0) / 100.0;
      final vol = (pct * _channelScale(ch) * _masterScale).clamp(0.0, 1.0);
      await p.setVolume(vol);
    }
  }

  void setFadeMinutes(int mins) {
    state = state.copyWith(fadeMinutes: mins);
    if (state.playing) {
      _startFadeTimer(mins);
    }
  }

  Future<void> setChannelVolume(SoundChannel ch, int pct) async {
    final next = Map<SoundChannel, int>.from(state.volumes)
      ..[ch] = pct.clamp(0, 100);
    state = state.copyWith(volumes: next);
    if (state.playing) {
      await _applyVolumes();
    }
  }

  Future<void> applyPreset(String presetKey) async {
    const presets = {
      'rain': {
        SoundChannel.pink: 75,
        SoundChannel.brown: 25,
        SoundChannel.ocean: 15,
        SoundChannel.delta: 0,
      },
      'cabin': {
        SoundChannel.pink: 15,
        SoundChannel.brown: 80,
        SoundChannel.ocean: 0,
        SoundChannel.delta: 20,
      },
      'ocean': {
        SoundChannel.pink: 25,
        SoundChannel.brown: 20,
        SoundChannel.ocean: 80,
        SoundChannel.delta: 10,
      },
      'focus': {
        SoundChannel.pink: 20,
        SoundChannel.brown: 35,
        SoundChannel.ocean: 15,
        SoundChannel.delta: 70,
      },
    };
    final p = presets[presetKey];
    if (p == null) return;
    state = state.copyWith(volumes: p);
    if (!state.playing) {
      await start();
    } else {
      await _applyVolumes();
    }
  }

  Future<void> start() async {
    try {
      await _ensureInitialized();
      _masterScale = 1.0;
      for (final ch in SoundChannel.values) {
        final player = _players[ch]!;
        final bytes = _buffers[ch]!;
        final pct = (state.volumes[ch] ?? 0) / 100.0;
        await player.setVolume(
            (pct * _channelScale(ch) * _masterScale).clamp(0.0, 1.0));
        await player.play(BytesSource(bytes, mimeType: 'audio/wav'));
      }
      state = state.copyWith(playing: true, clearError: true);
      _startFadeTimer(state.fadeMinutes);
    } catch (e) {
      state = state.copyWith(
        playing: false,
        error: 'Audio playback unavailable: $e',
      );
    }
  }

  void _startFadeTimer(int fadeMinutes) {
    _tickTimer?.cancel();
    if (fadeMinutes <= 0) {
      state = state.copyWith(clearRemaining: true);
      return;
    }
    var remaining = fadeMinutes * 60;
    state = state.copyWith(remainingSeconds: remaining);
    _tickTimer = Timer.periodic(const Duration(seconds: 1), (timer) async {
      remaining -= 1;
      if (remaining <= 0) {
        timer.cancel();
        await stop();
        return;
      }
      // Graceful fade during final 15 seconds
      if (remaining <= 15) {
        _masterScale = remaining / 15.0;
        await _applyVolumes();
      }
      state = state.copyWith(remainingSeconds: remaining);
    });
  }

  Future<void> stop() async {
    _tickTimer?.cancel();
    _masterScale = 1.0;
    for (final p in _players.values) {
      await p.stop();
    }
    state = state.copyWith(playing: false, clearRemaining: true);
  }
}

final soundscapeProvider =
    NotifierProvider<SoundscapeController, SoundscapeState>(
  SoundscapeController.new,
);
