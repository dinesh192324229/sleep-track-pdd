import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:sleeptrack/core/services/export_service.dart';
import 'package:sleeptrack/core/services/sleep_analyzer.dart';
import 'package:sleeptrack/core/services/soundscape_synthesizer.dart';
import 'package:sleeptrack/core/services/suggestion_engine.dart';
import 'package:sleeptrack/core/utils/time_utils.dart';
import 'package:sleeptrack/data/models/sleep_log.dart';
import 'package:sleeptrack/data/models/user_profile.dart';

void main() {
  test('computeTimeInBedMinutes handles overnight and same-day windows', () {
    expect(computeTimeInBedMinutes('23:00', '07:00'), 480);
    expect(computeTimeInBedMinutes('00:30', '07:30'), 420);
    expect(computeTimeInBedMinutes('13:00', '14:30'), 90);
  });

  test('analyzeSleepEntry computes realistic score, efficiency, and 100% architecture sum', () {
    const goals = UserProfile(
      id: 'u1',
      name: 'Test',
      email: 'test@example.com',
      targetDurationMins: 480,
      targetBedtime: '23:00',
    );
    final result = SleepAnalyzer.analyzeSleepEntry(
      const SleepLogInput(
        sleepDate: '2026-12-10',
        bedtime: '23:00',
        waketime: '07:00',
        latencyMins: 15,
        awakeningsCount: 0,
        awakeMins: 0,
        restfulness: 5,
        mood: 'energized',
        factorExercise: true,
        factorWindDown: true,
        roomTemp: 'cool',
      ),
      userGoals: goals,
    );

    expect(result.timeInBedMins, 480);
    expect(result.actualSleepMins, 465);
    expect(result.sleepScore, inInclusiveRange(90, 100));
    final stageSum =
        ((result.deepPct + result.remPct + result.lightPct) * 10).round() / 10.0;
    expect(stageSum, 100.0);
  });

  test('computeSleepCycles calculates 90-minute cycle bedtimes accurately', () {
    final windows =
        SleepAnalyzer.computeSleepCycles(targetWakeTime: '07:00', latencyMins: 15);
    expect(windows.length, 3);
    final fiveCycles = windows.firstWhere((w) => w.cycles == 5);
    expect(fiveCycles.sleepHours, 7.5);
    expect(fiveCycles.fallAsleepBy, '23:30');
    expect(fiveCycles.recommendedBedtime, '23:15');
  });

  test('computeFactorCorrelations & SuggestionEngine identify negative habits', () {
    const goals = UserProfile(
      id: 'u1',
      name: 'Test',
      email: 'test@example.com',
      targetDurationMins: 480,
      targetBedtime: '23:00',
      targetWaketime: '07:00',
      caffeineCutoff: '14:00',
    );
    final logs = [
      SleepAnalyzer.analyzeSleepEntry(
        const SleepLogInput(
          sleepDate: '2026-12-01',
          bedtime: '23:00',
          waketime: '07:00',
          latencyMins: 12,
          restfulness: 5,
          factorExercise: true,
          roomTemp: 'cool',
        ),
        userGoals: goals,
      ),
      SleepAnalyzer.analyzeSleepEntry(
        const SleepLogInput(
          sleepDate: '2026-12-02',
          bedtime: '23:05',
          waketime: '07:05',
          latencyMins: 15,
          restfulness: 4,
          factorExercise: true,
          roomTemp: 'cool',
        ),
        userGoals: goals,
      ),
      SleepAnalyzer.analyzeSleepEntry(
        const SleepLogInput(
          sleepDate: '2026-12-03',
          bedtime: '00:40',
          waketime: '06:30',
          latencyMins: 40,
          awakeningsCount: 2,
          awakeMins: 25,
          restfulness: 2,
          factorCaffeineLate: true,
          factorScreenBeforeBed: true,
          roomTemp: 'warm',
        ),
        userGoals: goals,
      ),
      SleepAnalyzer.analyzeSleepEntry(
        const SleepLogInput(
          sleepDate: '2026-12-04',
          bedtime: '00:50',
          waketime: '06:30',
          latencyMins: 38,
          awakeningsCount: 2,
          awakeMins: 20,
          restfulness: 2,
          factorCaffeineLate: true,
          factorScreenBeforeBed: true,
          roomTemp: 'warm',
        ),
        userGoals: goals,
      ),
      SleepAnalyzer.analyzeSleepEntry(
        const SleepLogInput(
          sleepDate: '2026-12-05',
          bedtime: '01:00',
          waketime: '06:40',
          latencyMins: 35,
          awakeningsCount: 1,
          awakeMins: 15,
          restfulness: 2,
          factorCaffeineLate: true,
          factorScreenBeforeBed: true,
          roomTemp: 'warm',
        ),
        userGoals: goals,
      ),
    ];

    final metrics =
        SleepAnalyzer.computeDashboardMetrics(logs, userGoals: goals);
    final correlations = SleepAnalyzer.computeFactorCorrelations(logs);
    final suggestions = SuggestionEngine.generateSuggestions(
      logs: logs,
      metrics: metrics,
      correlations: correlations,
      userGoals: goals,
    );

    final screenCorr = correlations
        .firstWhere((c) => c.key == 'factor_screen_before_bed');
    expect(screenCorr.scoreDelta, lessThan(0));
    expect(suggestions.any((s) => s.key == 'digital_sunset_curfew'), isTrue);
    expect(suggestions.any((s) => s.key == 'caffeine_cutoff_rule'), isTrue);

    final hypnogram = SleepAnalyzer.generateNightHypnogram(logs.first);
    expect(hypnogram.length, greaterThanOrEqualTo(4));

    final sim = SleepAnalyzer.simulate(
      metrics: metrics,
      correlations: correlations,
      extraSleepMins: 30,
      cutCaffeine: true,
      cutScreens: true,
      addExercise: true,
      coolRoom: true,
      addWindDown: true,
    );
    expect(sim.projectedScore, greaterThanOrEqualTo(sim.baseScore));
  });

  test('SoundscapeSynthesizer produces valid RIFF WAV buffers', () {
    for (final bytes in [
      SoundscapeSynthesizer.buildPinkNoiseWav(seconds: 1),
      SoundscapeSynthesizer.buildBrownNoiseWav(seconds: 1),
      SoundscapeSynthesizer.buildOceanSurfWav(seconds: 1),
      SoundscapeSynthesizer.buildDeltaHarmonicWav(seconds: 1),
    ]) {
      expect(bytes.length, greaterThan(44));
      expect(utf8.decode(bytes.sublist(0, 4)), 'RIFF');
      expect(utf8.decode(bytes.sublist(8, 12)), 'WAVE');
    }
  });

  test('ExportService builds valid CSV and JSON payloads', () {
    final log = SleepAnalyzer.analyzeSleepEntry(
      const SleepLogInput(
        sleepDate: '2026-12-10',
        bedtime: '23:00',
        waketime: '07:00',
        notes: 'Test "quoted" note',
      ),
    );
    final csv = ExportService.buildCsv([log]);
    expect(csv, contains('sleep_date,bedtime,waketime'));
    expect(csv, contains('"Test ""quoted"" note"'));

    final jsonMap =
        jsonDecode(ExportService.buildJson([log])) as Map<String, dynamic>;
    expect((jsonMap['logs'] as List).length, 1);
  });
}
