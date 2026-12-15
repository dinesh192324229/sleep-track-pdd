import 'dart:math' as math;
import 'dart:typed_data';

enum SoundChannel { pink, brown, ocean, delta }

/// Offline procedural WAV PCM synthesizer mirroring public/soundscape.js.
/// Generates seamless loopable 16-bit mono PCM WAV buffers in memory.
class SoundscapeSynthesizer {
  SoundscapeSynthesizer._();

  static const int sampleRate = 22050;

  static Uint8List buildPinkNoiseWav({int seconds = 6}) {
    final rng = math.Random(101);
    final total = sampleRate * seconds;
    final samples = Float64List(total);
    var b0 = 0.0, b1 = 0.0, b2 = 0.0, b3 = 0.0, b4 = 0.0, b5 = 0.0, b6 = 0.0;
    for (var i = 0; i < total; i++) {
      final white = rng.nextDouble() * 2.0 - 1.0;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      samples[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    _crossfadeLoop(samples, sampleRate ~/ 4);
    return _encodeWav16(samples);
  }

  static Uint8List buildBrownNoiseWav({int seconds = 6}) {
    final rng = math.Random(202);
    final total = sampleRate * seconds;
    final samples = Float64List(total);
    var lastOut = 0.0;
    for (var i = 0; i < total; i++) {
      final white = rng.nextDouble() * 2.0 - 1.0;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      samples[i] = (lastOut * 2.2).clamp(-0.95, 0.95);
    }
    _crossfadeLoop(samples, sampleRate ~/ 4);
    return _encodeWav16(samples);
  }

  static Uint8List buildOceanSurfWav({int seconds = 9}) {
    final rng = math.Random(303);
    final total = sampleRate * seconds;
    final samples = Float64List(total);
    var b0 = 0.0, b1 = 0.0, b2 = 0.0, b3 = 0.0, b4 = 0.0, b5 = 0.0, b6 = 0.0;
    var lp = 0.0;
    const alpha = 0.10; // ~380 Hz low-pass characteristic
    for (var i = 0; i < total; i++) {
      final white = rng.nextDouble() * 2.0 - 1.0;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      final pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;

      lp = lp + alpha * (pink - lp);
      final t = i / sampleRate;
      final swell = 0.55 + 0.38 * math.sin(2.0 * math.pi * (1.0 / seconds) * t);
      samples[i] = (lp * swell * 2.0).clamp(-0.95, 0.95);
    }
    _crossfadeLoop(samples, sampleRate ~/ 3);
    return _encodeWav16(samples);
  }

  static Uint8List buildDeltaHarmonicWav({int seconds = 4}) {
    // 110 Hz and 112.5 Hz both complete integer cycles over 4 seconds (440 and 450 cycles).
    final total = sampleRate * seconds;
    final samples = Float64List(total);
    for (var i = 0; i < total; i++) {
      final t = i / sampleRate;
      final s1 = math.sin(2.0 * math.pi * 110.0 * t);
      final s2 = math.sin(2.0 * math.pi * 112.5 * t);
      samples[i] = (s1 + s2) * 0.22;
    }
    return _encodeWav16(samples);
  }

  static void _crossfadeLoop(Float64List samples, int fadeSamples) {
    final n = samples.length;
    final f = math.min(fadeSamples, n ~/ 4);
    for (var i = 0; i < f; i++) {
      final w = i / f;
      final tailIdx = n - f + i;
      final blended = samples[i] * w + samples[tailIdx] * (1.0 - w);
      samples[i] = blended;
      samples[tailIdx] = blended;
    }
  }

  static Uint8List _encodeWav16(Float64List samples) {
    final dataSize = samples.length * 2;
    final byteData = ByteData(44 + dataSize);

    void writeStr(int offset, String s) {
      for (var i = 0; i < s.length; i++) {
        byteData.setUint8(offset + i, s.codeUnitAt(i));
      }
    }

    writeStr(0, 'RIFF');
    byteData.setUint32(4, 36 + dataSize, Endian.little);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    byteData.setUint32(16, 16, Endian.little);
    byteData.setUint16(20, 1, Endian.little); // PCM
    byteData.setUint16(22, 1, Endian.little); // Mono
    byteData.setUint32(24, sampleRate, Endian.little);
    byteData.setUint32(28, sampleRate * 2, Endian.little);
    byteData.setUint16(32, 2, Endian.little);
    byteData.setUint16(34, 16, Endian.little);
    writeStr(36, 'data');
    byteData.setUint32(40, dataSize, Endian.little);

    for (var i = 0; i < samples.length; i++) {
      final clamped = samples[i].clamp(-1.0, 1.0);
      byteData.setInt16(44 + i * 2, (clamped * 32767).round(), Endian.little);
    }
    return byteData.buffer.asUint8List();
  }
}
