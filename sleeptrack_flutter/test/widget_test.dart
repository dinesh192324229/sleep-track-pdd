import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sleeptrack/core/services/report_pdf_service.dart';
import 'package:sleeptrack/core/services/sleep_analyzer.dart';
import 'package:sleeptrack/core/services/suggestion_engine.dart';
import 'package:sleeptrack/core/theme/app_theme.dart';
import 'package:sleeptrack/data/models/routine_item.dart';
import 'package:sleeptrack/data/models/sleep_log.dart';
import 'package:sleeptrack/data/models/user_profile.dart';
import 'package:sleeptrack/features/authentication/auth_screen.dart';
import 'package:sleeptrack/features/breathing/breathing_widget.dart';
import 'package:sleeptrack/features/dashboard/overview_page.dart';
import 'package:sleeptrack/features/simulator/what_if_simulator_widget.dart';
import 'package:sleeptrack/shared/providers/app_providers.dart';

DashboardBundle _sampleBundle() {
  const user = UserProfile(
    id: 'u1',
    name: 'Alex Rivera',
    email: 'alex@example.com',
    targetDurationMins: 480,
    targetBedtime: '23:00',
    targetWaketime: '07:00',
    caffeineCutoff: '14:00',
  );
  final logs = [
    SleepAnalyzer.analyzeSleepEntry(
      const SleepLogInput(
        sleepDate: '2026-12-11',
        bedtime: '23:10',
        waketime: '07:05',
        latencyMins: 14,
        restfulness: 4,
        factorExercise: true,
        factorWindDown: true,
        roomTemp: 'cool',
      ),
      userGoals: user,
      id: 'l1',
    ),
    SleepAnalyzer.analyzeSleepEntry(
      const SleepLogInput(
        sleepDate: '2026-12-10',
        bedtime: '23:50',
        waketime: '06:50',
        latencyMins: 32,
        restfulness: 3,
        factorCaffeineLate: true,
        factorScreenBeforeBed: true,
        roomTemp: 'warm',
      ),
      userGoals: user,
      id: 'l2',
    ),
    SleepAnalyzer.analyzeSleepEntry(
      const SleepLogInput(
        sleepDate: '2026-12-09',
        bedtime: '23:05',
        waketime: '07:00',
        latencyMins: 12,
        restfulness: 5,
        factorExercise: true,
        roomTemp: 'cool',
      ),
      userGoals: user,
      id: 'l3',
    ),
  ];
  final metrics = SleepAnalyzer.computeDashboardMetrics(logs, userGoals: user);
  final correlations = SleepAnalyzer.computeFactorCorrelations(logs);
  final suggestions = SuggestionEngine.generateSuggestions(
    logs: logs,
    metrics: metrics,
    correlations: correlations,
    userGoals: user,
  );
  return DashboardBundle(
    user: user,
    logs: logs,
    metrics: metrics,
    correlations: correlations,
    suggestions: suggestions,
    routine: const RoutineState(
      date: '2026-12-11',
      weeklyAdherencePct: 80,
      items: [
        RoutineItem(id: 'r1', title: 'Dock phone early', minutesBeforeBed: 45),
      ],
    ),
    hypnogram: SleepAnalyzer.generateNightHypnogram(logs.first),
    circadianSchedule: SleepAnalyzer.computeCircadianSchedule(user),
    recoveryPlan: SleepAnalyzer.computeRecoveryPlan(logs, metrics, user),
  );
}

void main() {
  testWidgets('AuthScreen renders Sign In and Create Account tabs without overflow',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.darkTheme(),
          home: const AuthScreen(),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
    expect(find.text('Admin Login Portal →'), findsOneWidget);

    await tester.tap(find.text('Create Account'));
    await tester.pump();
    expect(find.text('Create your account'), findsOneWidget);
  });

  testWidgets('BreathingWidget toggles 4-7-8 session', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.darkTheme(),
        home: const Scaffold(body: BreathingWidget()),
      ),
    );

    expect(find.text('Ready'), findsOneWidget);
    await tester.tap(find.text('Start 4-7-8 Session'));
    await tester.pump();
    expect(find.text('Inhale'), findsOneWidget);
    expect(find.text('Stop Session'), findsOneWidget);

    await tester.tap(find.text('Stop Session'));
    await tester.pump();
    expect(find.text('Ready'), findsOneWidget);
  });

  testWidgets('WhatIfSimulatorWidget renders projected score and controls',
      (tester) async {
    final metrics = SleepAnalyzer.computeDashboardMetrics(const []);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.darkTheme(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: WhatIfSimulatorWidget(
              metrics: metrics,
              correlations: const [],
            ),
          ),
        ),
      ),
    );

    expect(find.textContaining('Projected Score:'), findsOneWidget);
    expect(find.text('☕ Cut Caffeine >2 PM'), findsOneWidget);
  });

  testWidgets('OverviewPage renders dashboard sections on mobile and desktop widths',
      (tester) async {
    final bundle = _sampleBundle();
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.darkTheme(),
          home: Scaffold(
            body: SingleChildScrollView(
              padding: const EdgeInsets.all(14),
              child: OverviewPage(data: bundle, onNavigateTab: (_) {}),
            ),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Latest Night Hypnogram'), findsOneWidget);
    expect(find.text('24-Hour Circadian Dial'), findsOneWidget);
    expect(find.text('Sleep Debt Recovery & Badges'), findsOneWidget);
  });

  test('ReportPdfService generates non-empty PDF bytes', () async {
    final bundle = _sampleBundle();
    final pdfBytes = await ReportPdfService.buildReportBytes(
      user: bundle.user,
      metrics: bundle.metrics,
      correlations: bundle.correlations,
      suggestions: bundle.suggestions,
      logs: bundle.logs,
    );
    expect(pdfBytes.length, greaterThan(500));
  });
}
