import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/constants/app_colors.dart';
import '../../core/utils/time_utils.dart';
import '../../core/widgets/aurora_background.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../core/widgets/sleep_charts.dart';
import '../../data/models/admin_overview.dart';
import '../../shared/providers/app_providers.dart';
import '../suggestions/suggestion_card_widget.dart';

class AdminDashboardPage extends ConsumerStatefulWidget {
  const AdminDashboardPage({super.key});

  @override
  ConsumerState<AdminDashboardPage> createState() => _AdminDashboardPageState();
}

class _AdminDashboardPageState extends ConsumerState<AdminDashboardPage> {
  String _search = '';
  String _statusFilter = 'all';

  Future<void> _inspectUser(String userId) async {
    try {
      final detail =
          await ref.read(sleepRepositoryProvider).getAdminUserDetail(userId);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => _InspectUserDialog(detail: detail),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Inspect failed: $e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final overviewAsync = ref.watch(adminOverviewProvider);

    return Scaffold(
      body: AuroraBackground(
        child: SafeArea(
          child: overviewAsync.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (err, _) => Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: GlassCard(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.admin_panel_settings_outlined,
                          size: 40, color: AppColors.amber),
                      const SizedBox(height: 12),
                      Text(
                        err.toString().replaceFirst('Exception: ', ''),
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: AppColors.rose),
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: () => context.go('/admin-login'),
                        child: const Text('Go to Admin Login'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            data: (overview) => _buildContent(context, overview),
          ),
        ),
      ),
    );
  }

  Widget _buildContent(BuildContext context, AdminOverview overview) {
    final s = overview.summary;
    final q = _search.trim().toLowerCase();
    final filtered = overview.users.where((u) {
      final matchesStatus =
          _statusFilter == 'all' || u.status == _statusFilter;
      final matchesQ = q.isEmpty ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.topIssue.toLowerCase().includes(q);
      return matchesStatus && matchesQ;
    }).toList();

    final isWide = MediaQuery.sizeOf(context).width >= 900;

    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: AppColors.borderSubtle)),
          ),
          child: Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 10,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      gradient: const LinearGradient(
                        colors: [AppColors.amber, AppColors.orange],
                      ),
                    ),
                    child: const Center(
                        child: Text('🛡', style: TextStyle(fontSize: 18))),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Wrap(
                        spacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text('SleepTrack Admin Console',
                              style: TextStyle(
                                  fontSize: 17, fontWeight: FontWeight.w800)),
                          PillBadge(
                              text: 'User Monitoring', tone: PillTone.amber),
                        ],
                      ),
                      Text(
                        'Signed in as ${overview.admin.name} (${overview.admin.email})',
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 12),
                      ),
                    ],
                  ),
                ],
              ),
              Wrap(
                spacing: 8,
                children: [
                  TextButton(
                    onPressed: () => context.go('/'),
                    child: const Text('User App ↗'),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => ref.invalidate(adminOverviewProvider),
                    icon: const Icon(Icons.refresh, size: 16),
                    label: const Text('Refresh'),
                  ),
                  TextButton(
                    onPressed: () async {
                      await ref.read(sleepRepositoryProvider).signOut();
                      if (context.mounted) context.go('/admin-login');
                    },
                    child: const Text('Sign Out'),
                  ),
                ],
              ),
            ],
          ),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                LayoutBuilder(
                  builder: (context, c) {
                    final cols = c.maxWidth >= 900
                        ? 4
                        : c.maxWidth >= 540
                            ? 2
                            : 1;
                    final kpis = [
                      GlassCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Registered Users',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12)),
                            const SizedBox(height: 8),
                            Text('${s.totalUsers}',
                                style: const TextStyle(
                                    fontSize: 26, fontWeight: FontWeight.w800)),
                            Text('Active (7d): ${s.activeUsers7d}',
                                style: const TextStyle(
                                    color: AppColors.textMuted, fontSize: 12)),
                          ],
                        ),
                      ),
                      GlassCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Total Sleep Logs',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12)),
                            const SizedBox(height: 8),
                            Text('${s.totalLogs}',
                                style: const TextStyle(
                                    fontSize: 26, fontWeight: FontWeight.w800)),
                            const Text('Across all tracked users',
                                style: TextStyle(
                                    color: AppColors.textMuted, fontSize: 12)),
                          ],
                        ),
                      ),
                      GlassCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Platform Avg Score',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12)),
                            const SizedBox(height: 8),
                            Text('${s.platformAvgScore}/100',
                                style: const TextStyle(
                                    fontSize: 26, fontWeight: FontWeight.w800)),
                            const Text('Cohort 7-day average',
                                style: TextStyle(
                                    color: AppColors.textMuted, fontSize: 12)),
                          ],
                        ),
                      ),
                      GlassCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Users At Risk',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12)),
                            const SizedBox(height: 8),
                            Text('${s.atRiskCount}',
                                style: const TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.rose)),
                            const Text('Score < 68 or Debt ≥ 4h',
                                style: TextStyle(
                                    color: AppColors.textMuted, fontSize: 12)),
                          ],
                        ),
                      ),
                    ];
                    if (cols == 4) {
                      return Row(
                        children: [
                          for (var i = 0; i < kpis.length; i++) ...[
                            Expanded(child: kpis[i]),
                            if (i < kpis.length - 1) const SizedBox(width: 14),
                          ],
                        ],
                      );
                    }
                    if (cols == 2) {
                      return Column(
                        children: [
                          Row(children: [
                            Expanded(child: kpis[0]),
                            const SizedBox(width: 12),
                            Expanded(child: kpis[1]),
                          ]),
                          const SizedBox(height: 12),
                          Row(children: [
                            Expanded(child: kpis[2]),
                            const SizedBox(width: 12),
                            Expanded(child: kpis[3]),
                          ]),
                        ],
                      );
                    }
                    return Column(
                      children: [
                        for (var i = 0; i < kpis.length; i++) ...[
                          kpis[i],
                          if (i < kpis.length - 1) const SizedBox(height: 10),
                        ],
                      ],
                    );
                  },
                ),
                const SizedBox(height: 18),
                GlassCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 12,
                        runSpacing: 12,
                        children: [
                          const Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Tracked Users Overview',
                                  style: TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w700)),
                              Text(
                                'Tap "Inspect" on any user to view their hypnogram, trends, and coaching alerts',
                                style: TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5),
                              ),
                            ],
                          ),
                          Wrap(
                            spacing: 10,
                            runSpacing: 10,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              SizedBox(
                                width: 220,
                                child: TextField(
                                  decoration: const InputDecoration(
                                    hintText: 'Search name, email, or issue...',
                                    prefixIcon: Icon(Icons.search, size: 18),
                                    isDense: true,
                                  ),
                                  onChanged: (v) =>
                                      setState(() => _search = v),
                                ),
                              ),
                              SegmentedButton<String>(
                                segments: const [
                                  ButtonSegment(
                                      value: 'all', label: Text('All')),
                                  ButtonSegment(
                                      value: 'At Risk', label: Text('At Risk')),
                                  ButtonSegment(
                                      value: 'Monitor', label: Text('Monitor')),
                                  ButtonSegment(
                                      value: 'Optimal', label: Text('Optimal')),
                                ],
                                selected: {_statusFilter},
                                onSelectionChanged: (val) =>
                                    setState(() => _statusFilter = val.first),
                              ),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      if (filtered.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 28),
                          child: Center(
                            child: Text(
                              'No tracked users match the current filter.',
                              style: TextStyle(color: AppColors.textSecondary),
                            ),
                          ),
                        )
                      else if (isWide)
                        SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: DataTable(
                            columns: const [
                              DataColumn(label: Text('User')),
                              DataColumn(label: Text('Status')),
                              DataColumn(label: Text('Avg Score')),
                              DataColumn(label: Text('Avg Sleep')),
                              DataColumn(label: Text('Consistency')),
                              DataColumn(label: Text('7d Debt')),
                              DataColumn(label: Text('Logs / Latest')),
                              DataColumn(label: Text('Primary Recommendation')),
                              DataColumn(label: Text('Inspect')),
                            ],
                            rows: filtered.map(_buildRow).toList(),
                          ),
                        )
                      else
                        Column(
                          children: filtered.map(_buildMobileCard).toList(),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  PillTone _statusTone(String s) {
    return switch (s) {
      'Optimal' => PillTone.teal,
      'Monitor' => PillTone.amber,
      'At Risk' => PillTone.rose,
      _ => PillTone.indigo,
    };
  }

  DataRow _buildRow(AdminTrackedUser u) {
    final scoreTone = u.avgScore >= 80
        ? PillTone.teal
        : u.avgScore >= 68
            ? PillTone.indigo
            : PillTone.rose;

    return DataRow(
      cells: [
        DataCell(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(u.name, style: const TextStyle(fontWeight: FontWeight.w700)),
              Text(u.email,
                  style: const TextStyle(
                      color: AppColors.textMuted, fontSize: 11.5)),
            ],
          ),
        ),
        DataCell(PillBadge(text: u.status, tone: _statusTone(u.status))),
        DataCell(PillBadge(
            text: u.totalLogs > 0 ? '${u.avgScore}' : '--', tone: scoreTone)),
        DataCell(Text(
            u.totalLogs > 0 ? formatDurationMins(u.avgDurationMins) : '--')),
        DataCell(Text(u.totalLogs > 0 ? '${u.consistencyPct}%' : '--')),
        DataCell(Text(
            u.totalLogs > 0 ? formatDurationMins(u.sleepDebt7dMins) : '--')),
        DataCell(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text('${u.totalLogs} logs'),
              Text(u.latestSleepDate ?? 'Never',
                  style: const TextStyle(
                      color: AppColors.textMuted, fontSize: 11.5)),
            ],
          ),
        ),
        DataCell(SizedBox(
          width: 210,
          child: Text(u.topIssue,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 12)),
        )),
        DataCell(
          OutlinedButton(
            onPressed: () => _inspectUser(u.id),
            child: const Text('Inspect'),
          ),
        ),
      ],
    );
  }

  Widget _buildMobileCard(AdminTrackedUser u) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.bgBase.withValues(alpha: 0.72),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(u.name,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text(u.email,
                        style: const TextStyle(
                            color: AppColors.textMuted, fontSize: 12)),
                  ],
                ),
              ),
              PillBadge(text: u.status, tone: _statusTone(u.status)),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Score: ${u.totalLogs > 0 ? u.avgScore : '--'} • '
            'Sleep: ${u.totalLogs > 0 ? formatDurationMins(u.avgDurationMins) : '--'} • '
            'Debt: ${u.totalLogs > 0 ? formatDurationMins(u.sleepDebt7dMins) : '--'}',
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 4),
          Text('Primary alert: ${u.topIssue}',
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: OutlinedButton(
              onPressed: () => _inspectUser(u.id),
              child: const Text('Inspect User'),
            ),
          ),
        ],
      ),
    );
  }
}

class _InspectUserDialog extends StatelessWidget {
  final AdminUserDetail detail;

  const _InspectUserDialog({required this.detail});

  @override
  Widget build(BuildContext context) {
    final u = detail.user;
    final m = detail.metrics;
    return Dialog(
      backgroundColor: AppColors.bgBase,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: AppColors.borderSubtle),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 820, maxHeight: 740),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${u.name} — Sleep Telemetry',
                            style: const TextStyle(
                                fontSize: 18, fontWeight: FontWeight.w800)),
                        Text(
                          '${u.email} • Chronotype: ${u.chronotype} • Goal: ${formatDurationMins(u.targetDurationMins)} (${u.targetBedtime}–${u.targetWaketime})',
                          style: const TextStyle(
                              color: AppColors.textSecondary, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          SizedBox(
                            width: 165,
                            child: StatBox(
                                label: '7-Day Score',
                                value: '${m.avgScore}/100'),
                          ),
                          SizedBox(
                            width: 165,
                            child: StatBox(
                                label: 'Avg Sleep',
                                value: formatDurationMins(m.avgDurationMins)),
                          ),
                          SizedBox(
                            width: 165,
                            child: StatBox(
                                label: 'Efficiency',
                                value: '${m.avgEfficiency}%'),
                          ),
                          SizedBox(
                            width: 165,
                            child: StatBox(
                                label: '7-Day Debt',
                                value: formatDurationMins(m.sleepDebt7dMins)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      const Text('Latest Night Hypnogram',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14.5)),
                      const SizedBox(height: 8),
                      HypnogramChart(
                          segments: detail.hypnogram, log: m.latestLog),
                      const SizedBox(height: 18),
                      const Text('Sleep Score & Duration Trend (14D)',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14.5)),
                      const SizedBox(height: 8),
                      SleepTrendChart(
                        logs: detail.logs,
                        targetDurationMins: u.targetDurationMins,
                        days: 14,
                      ),
                      const SizedBox(height: 18),
                      const Text('Top Personalized Suggestions',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14.5)),
                      const SizedBox(height: 8),
                      if (detail.suggestions.isEmpty)
                        const Text('No active suggestions.',
                            style: TextStyle(color: AppColors.textSecondary))
                      else
                        ...detail.suggestions
                            .take(3)
                            .map((s) => SuggestionCardWidget(suggestion: s)),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

extension _StringContains on String {
  bool includes(String other) => contains(other);
}
