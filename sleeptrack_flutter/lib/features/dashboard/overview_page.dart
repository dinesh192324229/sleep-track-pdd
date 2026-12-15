import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/utils/time_utils.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../core/widgets/sleep_charts.dart';
import '../../data/models/sleep_log.dart';
import '../../shared/providers/app_providers.dart';
import '../routine/routine_widgets.dart';
import '../sleep_tracking/sleep_log_modal.dart';
import '../suggestions/suggestion_card_widget.dart';

class OverviewPage extends ConsumerStatefulWidget {
  final DashboardBundle data;
  final ValueChanged<int> onNavigateTab;

  const OverviewPage({
    super.key,
    required this.data,
    required this.onNavigateTab,
  });

  @override
  ConsumerState<OverviewPage> createState() => _OverviewPageState();
}

class _OverviewPageState extends ConsumerState<OverviewPage> {
  int _trendDays = 7;

  String _greeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.data;
    final m = d.metrics;
    final firstName = d.user.name.split(' ').first;
    final optimalBed = m.cycleWindows.length > 1
        ? m.cycleWindows[1].recommendedBedtime
        : d.user.targetBedtime;
    final topSuggestions =
        d.suggestions.where((s) => s.status != 'dismissed').take(3).toList();

    return LayoutBuilder(
      builder: (context, constraints) {
        final w = constraints.maxWidth;
        final twoCol = w >= 860;
        final fourCol = w >= 1100;

        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _buildHeroBanner(context, d, firstName, optimalBed),
            const SizedBox(height: 18),
            _buildBentoKpis(d, fourCol, twoCol),
            const SizedBox(height: 18),
            _buildPair(
              twoCol: twoCol,
              left: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Latest Night Hypnogram',
                                  style: TextStyle(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                m.latestLog != null
                                    ? '${m.latestLog!.sleepDate} • ${m.latestLog!.bedtime} → ${m.latestLog!.waketime} (Estimated)'
                                    : 'Estimated ultradian sleep cycles across the night',
                                style: const TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        PillBadge(
                          text: m.latestLog != null
                              ? 'Score ${m.latestLog!.sleepScore}'
                              : 'Score --',
                          tone: PillTone.indigo,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    HypnogramChart(segments: d.hypnogram, log: m.latestLog),
                  ],
                ),
              ),
              right: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('24-Hour Circadian Dial',
                                  style: TextStyle(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                'Your biological rhythm & live solar/lunar marker',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        PillBadge(
                          text: 'Wake ${d.user.targetWaketime}',
                          tone: PillTone.teal,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    CircadianDialChart(
                      schedule: d.circadianSchedule,
                      targetBedtime: d.user.targetBedtime,
                      targetWaketime: d.user.targetWaketime,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 18),
            _buildPair(
              twoCol: twoCol,
              left: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 10,
                      runSpacing: 8,
                      children: [
                        const Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Sleep Duration & Score Trend',
                                style: TextStyle(
                                    fontSize: 16.5,
                                    fontWeight: FontWeight.w700)),
                            Text(
                              'Actual sleep hours vs goal with quality score curve',
                              style: TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 12.5),
                            ),
                          ],
                        ),
                        SegmentedButton<int>(
                          segments: const [
                            ButtonSegment(value: 7, label: Text('7D')),
                            ButtonSegment(value: 14, label: Text('14D')),
                            ButtonSegment(value: 30, label: Text('30D')),
                          ],
                          selected: {_trendDays},
                          onSelectionChanged: (s) =>
                              setState(() => _trendDays = s.first),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    SleepTrendChart(
                      logs: d.logs,
                      targetDurationMins: d.user.targetDurationMins,
                      days: _trendDays,
                    ),
                  ],
                ),
              ),
              right: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Sleep Debt Recovery & Badges',
                                  style: TextStyle(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                'Gradual bedtime shift + milestone progress',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        TextButton(
                          onPressed: () => widget.onNavigateTab(2),
                          child: const Text('Coach →'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (d.recoveryPlan.schedule.isNotEmpty) ...[
                      Text(
                        'To clear ${formatDurationMins(d.recoveryPlan.debtMins)} of debt smoothly without weekend oversleeping:',
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 12.5),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: d.recoveryPlan.schedule
                            .map(
                              (s) => Chip(
                                label: Text(
                                    '${s.dayLabel}: Bed by ${s.recommendedBedtime} (+${s.extraMins}m)',
                                    style: const TextStyle(fontSize: 12)),
                                backgroundColor: AppColors.bgElevated,
                              ),
                            )
                            .toList(),
                      ),
                    ] else
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.teal.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Text(
                          '✨ Sleep debt is cleared! Maintain your steady bedtime.',
                          style: TextStyle(color: AppColors.teal, fontSize: 12.5),
                        ),
                      ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: d.recoveryPlan.badges
                          .map(
                            (b) => Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 10, vertical: 8),
                              decoration: BoxDecoration(
                                color: b.unlocked
                                    ? AppColors.indigoStrong
                                        .withValues(alpha: 0.2)
                                    : AppColors.bgBase,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: b.unlocked
                                      ? AppColors.indigo.withValues(alpha: 0.6)
                                      : AppColors.borderSubtle,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(b.icon,
                                      style: const TextStyle(fontSize: 15)),
                                  const SizedBox(width: 6),
                                  Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(b.name,
                                          style: const TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700)),
                                      Text(b.detail,
                                          style: const TextStyle(
                                              color: AppColors.textMuted,
                                              fontSize: 10.5)),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          )
                          .toList(),
                    ),
                    const Divider(height: 24),
                    MiniRoutineSection(uid: d.user.id, routine: d.routine),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 18),
            _buildPair(
              twoCol: twoCol,
              left: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Top Personalized Suggestions',
                                  style: TextStyle(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                'Ranked by impact on your sleep score & latency',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        TextButton(
                          onPressed: () => widget.onNavigateTab(2),
                          child: const Text('Open Coach →'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (topSuggestions.isEmpty)
                      const Text('No active suggestions right now.',
                          style: TextStyle(color: AppColors.textSecondary))
                    else
                      ...topSuggestions.map(
                        (s) => SuggestionCardWidget(
                          suggestion: s,
                          compact: true,
                          onAction: (status) => ref
                              .read(sleepRepositoryProvider)
                              .setSuggestionStatus(
                                d.user.id,
                                key: s.key,
                                status: status,
                                routineSuggestion: status == 'adopted'
                                    ? s.routineSuggestion
                                    : null,
                              ),
                        ),
                      ),
                  ],
                ),
              ),
              right: GlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Latest Night Breakdown',
                                  style: TextStyle(
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                m.latestLog != null
                                    ? '${m.latestLog!.sleepDate} • ${m.latestLog!.bedtime} → ${m.latestLog!.waketime}'
                                    : 'No sessions recorded',
                                style: const TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                        ),
                        TextButton(
                          onPressed: () => widget.onNavigateTab(1),
                          child: const Text('Deep Dive →'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    _LatestNightDetail(log: m.latestLog),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildHeroBanner(
    BuildContext context,
    DashboardBundle d,
    String firstName,
    String optimalBed,
  ) {
    final m = d.metrics;
    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: Stack(
        children: [
          Positioned.fill(
            child: Image.asset(
              'assets/images/dashboard-banner.jpg',
              fit: BoxFit.cover,
            ),
          ),
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    AppColors.bgDeep.withValues(alpha: 0.88),
                    AppColors.bgBase.withValues(alpha: 0.65),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(22),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 16,
              runSpacing: 14,
              children: [
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 620),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const PillBadge(
                        text: 'Circadian Cloud Sync',
                        tone: PillTone.teal,
                      ),
                      const SizedBox(height: 10),
                      Text(
                        '${_greeting()}, $firstName',
                        style: const TextStyle(
                            fontSize: 24, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        d.logs.isNotEmpty
                            ? 'Your 7-day Sleep Score averages ${m.avgScore}/100 with ${m.avgEfficiency}% efficiency. Aim for lights-out by $optimalBed tonight for 5 restorative 90-min cycles.'
                            : 'Welcome! Log your first night of sleep or load sample data in History to preview full analytics.',
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 13.5),
                      ),
                    ],
                  ),
                ),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: () =>
                          showSleepLogModal(context, ref, user: d.user),
                      icon: const Icon(Icons.add, size: 17),
                      label: const Text('Log Last Night'),
                    ),
                    OutlinedButton.icon(
                      onPressed: () => widget.onNavigateTab(3),
                      icon: const Icon(Icons.headphones_outlined, size: 17),
                      label: const Text('Ambient Soundscape'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBentoKpis(DashboardBundle d, bool fourCol, bool twoCol) {
    final m = d.metrics;
    final verdict = m.avgScore >= 85
        ? 'Optimal Recovery'
        : m.avgScore >= 72
            ? 'Good Quality'
            : m.avgScore >= 55
                ? 'Moderate — Room to Improve'
                : 'Needs Attention';
    final durDelta = m.avgDurationMins - d.user.targetDurationMins;
    final durFrac = (m.avgDurationMins /
            (d.user.targetDurationMins <= 0 ? 1 : d.user.targetDurationMins))
        .clamp(0.0, 1.0);
    final debtFrac = (m.sleepDebt7dMins / 420.0).clamp(0.0, 1.0);

    final cards = [
      GlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text('Readiness & Quality',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                          fontWeight: FontWeight.w600)),
                ),
                const SizedBox(width: 8),
                PillBadge(
                  text:
                      '${m.scoreTrendDelta >= 0 ? '+' : ''}${m.scoreTrendDelta} pts',
                  tone: m.scoreTrendDelta >= 0 ? PillTone.teal : PillTone.rose,
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                ReadinessRingsChart(
                  score: m.avgScore,
                  efficiency: m.avgEfficiency,
                  consistency: m.consistencyPct,
                  size: 88,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(verdict,
                          style: const TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14)),
                      const SizedBox(height: 3),
                      Text(
                        m.latestLog != null
                            ? 'Last: ${m.latestLog!.sleepScore}/100'
                            : 'No nights yet',
                        style: const TextStyle(
                            color: AppColors.textMuted, fontSize: 12),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Eff ${m.avgEfficiency}% • Cons ${m.consistencyPct}%',
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 11.5),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      GlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text('7-Day Avg Sleep',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                          fontWeight: FontWeight.w600)),
                ),
                const SizedBox(width: 8),
                PillBadge(
                  text: '${durDelta >= 0 ? '+' : ''}${durDelta}m',
                  tone: durDelta >= 0 ? PillTone.teal : PillTone.amber,
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(formatDurationMins(m.avgDurationMins),
                style:
                    const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text('Target: ${formatDurationMins(d.user.targetDurationMins)}',
                style:
                    const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            const SizedBox(height: 12),
            LinearProgressIndicator(
              value: durFrac,
              minHeight: 6,
              borderRadius: BorderRadius.circular(99),
              color: AppColors.teal,
              backgroundColor: AppColors.borderSubtle,
            ),
          ],
        ),
      ),
      GlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text('Schedule Consistency',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                          fontWeight: FontWeight.w600)),
                ),
                SizedBox(width: 8),
                PillBadge(text: 'Rhythm', tone: PillTone.indigo),
              ],
            ),
            const SizedBox(height: 12),
            Text('${m.consistencyPct}%',
                style:
                    const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(
              'Bed drift: ±${m.bedtimeStdDevMins}m • Wake: ±${m.waketimeStdDevMins}m',
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
            ),
            const SizedBox(height: 12),
            LinearProgressIndicator(
              value: (m.consistencyPct / 100.0).clamp(0.0, 1.0),
              minHeight: 6,
              borderRadius: BorderRadius.circular(99),
              color: AppColors.indigo,
              backgroundColor: AppColors.borderSubtle,
            ),
          ],
        ),
      ),
      GlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text('7-Day Sleep Debt',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                          fontWeight: FontWeight.w600)),
                ),
                const SizedBox(width: 8),
                PillBadge(
                  text: m.sleepDebt7dMins > 180 ? 'High Debt' : 'Manageable',
                  tone:
                      m.sleepDebt7dMins > 180 ? PillTone.rose : PillTone.teal,
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(formatDurationMins(m.sleepDebt7dMins),
                style:
                    const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text('Social jetlag: ${m.socialJetlagMins}m',
                style:
                    const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            const SizedBox(height: 12),
            LinearProgressIndicator(
              value: debtFrac,
              minHeight: 6,
              borderRadius: BorderRadius.circular(99),
              color: AppColors.rose,
              backgroundColor: AppColors.borderSubtle,
            ),
          ],
        ),
      ),
    ];

    if (fourCol) {
      return IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var i = 0; i < cards.length; i++) ...[
              Expanded(child: cards[i]),
              if (i < cards.length - 1) const SizedBox(width: 14),
            ],
          ],
        ),
      );
    }

    if (twoCol) {
      return Column(
        children: [
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: cards[0]),
                const SizedBox(width: 14),
                Expanded(child: cards[1]),
              ],
            ),
          ),
          const SizedBox(height: 14),
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: cards[2]),
                const SizedBox(width: 14),
                Expanded(child: cards[3]),
              ],
            ),
          ),
        ],
      );
    }

    return Column(
      children: [
        for (var i = 0; i < cards.length; i++) ...[
          cards[i],
          if (i < cards.length - 1) const SizedBox(height: 12),
        ],
      ],
    );
  }

  Widget _buildPair({
    required bool twoCol,
    required Widget left,
    required Widget right,
  }) {
    if (twoCol) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: left),
          const SizedBox(width: 16),
          Expanded(child: right),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [left, const SizedBox(height: 14), right],
    );
  }
}

class _LatestNightDetail extends StatelessWidget {
  final SleepLog? log;

  const _LatestNightDetail({required this.log});

  @override
  Widget build(BuildContext context) {
    if (log == null) {
      return const Text(
        'Tap "+ Log Sleep" to record your first night.',
        style: TextStyle(color: AppColors.textSecondary),
      );
    }

    final l = log!;
    final tags = <String>[
      'Mood: ${l.mood}',
      'Room: ${l.roomTemp}',
      if (l.factorExercise == 1) '🏃 Exercise',
      if (l.factorWindDown == 1) '🧘 Wind-Down',
      if (l.factorCaffeineLate == 1) '☕ Late Caffeine',
      if (l.factorScreenBeforeBed == 1) '📱 Late Screens',
      if (l.factorLateMeal == 1) '🍽 Late Meal',
      if (l.factorAlcohol == 1) '🍷 Alcohol',
      if (l.factorHighStress == 1) '⚡ High Stress',
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: StatBox(
                  label: 'Actual Sleep',
                  value: formatDurationMins(l.actualSleepMins)),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: StatBox(
                  label: 'Efficiency', value: '${l.sleepEfficiency}%'),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: StatBox(label: 'Latency', value: '${l.latencyMins}m'),
            ),
          ],
        ),
        const SizedBox(height: 14),
        const Text('Estimated Sleep Architecture (Manual Log Model)',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12)),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: SizedBox(
            height: 12,
            child: Row(
              children: [
                Expanded(
                  flex: (l.deepPct * 10).round(),
                  child: Container(color: AppColors.teal),
                ),
                Expanded(
                  flex: (l.remPct * 10).round(),
                  child: Container(color: AppColors.violet),
                ),
                Expanded(
                  flex: (l.lightPct * 10).round(),
                  child: Container(color: AppColors.sky),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Deep ${l.deepPct}% • REM ${l.remPct}% • Light ${l.lightPct}%',
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 12),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: tags
              .map((t) => PillBadge(text: t, tone: PillTone.indigo))
              .toList(),
        ),
        if (l.notes.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text('“${l.notes}”',
              style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontStyle: FontStyle.italic,
                  fontSize: 12.5)),
        ],
      ],
    );
  }
}
