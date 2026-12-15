import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../data/models/user_profile.dart';
import '../../features/dashboard/overview_page.dart';
import '../../features/profile/profile_page.dart';
import '../../features/reports/report_modal.dart';
import '../../features/sleep_analytics/analytics_page.dart';
import '../../features/sleep_history/history_page.dart';
import '../../features/sleep_tracking/sleep_log_modal.dart';
import '../../features/soundscape/soundscape_page.dart';
import '../../features/suggestions/coach_simulator_page.dart';
import '../../shared/providers/app_providers.dart';
import '../constants/app_colors.dart';
import '../services/soundscape_service.dart';
import '../utils/time_utils.dart';
import 'aurora_background.dart';
import 'pill_badge.dart';

class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key});

  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  int _tabIndex = 0;
  Timer? _clockTimer;
  String _timerDisplay = 'Sleep Timer';

  static const _pages = [
    (
      title: 'Sleep Overview',
      sub: 'Circadian readiness, ultradian hypnogram, and recovery intelligence',
      label: 'Overview',
      icon: Icons.nightlight_round,
    ),
    (
      title: 'Hypnogram & Cycles',
      sub: 'Sleep architecture, schedule drift, and habit correlations',
      label: 'Analytics',
      icon: Icons.show_chart,
    ),
    (
      title: 'Coach & What-If Simulator',
      sub: 'Project improvements, tailored coaching, and 4-7-8 breathing',
      label: 'Coach',
      icon: Icons.auto_awesome,
    ),
    (
      title: 'Soundscape Studio',
      sub: 'Procedural pink/brown noise, ocean surf & delta wave mixer',
      label: 'Soundscape',
      icon: Icons.headphones,
    ),
    (
      title: 'Sleep History',
      sub: 'Search, edit, or export your recorded sleep sessions',
      label: 'History',
      icon: Icons.history,
    ),
    (
      title: 'Goals & Profile',
      sub: 'Customize sleep duration targets, chronotype, and cutoffs',
      label: 'Profile',
      icon: Icons.tune,
    ),
  ];

  @override
  void initState() {
    super.initState();
    _clockTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    super.dispose();
  }

  String _formatTimerElapsed(ActiveTimerData? timer) {
    if (timer == null) return 'Sleep Timer';
    final started = DateTime.tryParse(timer.startedAt);
    if (started == null) return '00:00:00';
    final secs =
        DateTime.now().toUtc().difference(started.toUtc()).inSeconds.clamp(0, 864000);
    final h = secs ~/ 3600;
    final m = (secs % 3600) ~/ 60;
    final s = secs % 60;
    return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  ({String label, PillTone tone}) _liveCircadianPhase(UserProfile user) {
    final now = DateTime.now();
    final mins = now.hour * 60 + now.minute;
    final cutoff = parseTimeToMinutes(user.caffeineCutoff);
    final bed = parseTimeToMinutes(user.targetBedtime);
    final wake = parseTimeToMinutes(user.targetWaketime);

    if (mins >= wake && mins < wake + 120) {
      return (
        label: '☀ Morning Cortisol & Sunlight Window',
        tone: PillTone.amber,
      );
    }
    if (mins >= wake + 120 && mins < cutoff) {
      return (
        label: '⚡ Peak Focus • Caffeine Cutoff ${user.caffeineCutoff}',
        tone: PillTone.teal,
      );
    }
    if (mins >= cutoff && mins < bed - 60) {
      return (
        label: '🍵 Caffeine Cutoff Active • Herbal Tea Only',
        tone: PillTone.indigo,
      );
    }
    if (mins >= bed - 60 && mins < bed) {
      return (
        label: '🌙 Melatonin Rise • Start Wind-Down',
        tone: PillTone.indigo,
      );
    }
    return (label: '💤 Rest & Recovery Window', tone: PillTone.teal);
  }

  Future<void> _toggleTimer(DashboardBundle data) async {
    final repo = ref.read(sleepRepositoryProvider);
    final timer = data.user.activeTimer;
    if (timer == null) {
      await repo.startTimer(data.user.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Bedtime sleep timer started. Rest well!')),
        );
      }
    } else {
      final draft = await repo.stopTimer(data.user.id, timer);
      if (mounted) {
        await showSleepLogModal(context, ref, user: data.user, draft: draft);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final bundleAsync = ref.watch(dashboardBundleProvider);
    final soundPlaying = ref.watch(soundscapeProvider.select((s) => s.playing));

    return bundleAsync.when(
      loading: () => const Scaffold(
        body: AuroraBackground(
          child: Center(child: CircularProgressIndicator()),
        ),
      ),
      error: (err, _) => Scaffold(
        body: AuroraBackground(
          child: Center(
            child: Text('Error loading SleepTrack: $err',
                style: const TextStyle(color: AppColors.rose)),
          ),
        ),
      ),
      data: (data) {
        if (data == null) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) context.go('/auth');
          });
          return const Scaffold(
            body: AuroraBackground(
              child: Center(child: CircularProgressIndicator()),
            ),
          );
        }

        _timerDisplay = _formatTimerElapsed(data.user.activeTimer);
        final isDesktop = MediaQuery.sizeOf(context).width >= 940;
        final highCount = data.suggestions
            .where((s) => s.status == 'active' && s.priority == 'high')
            .length;
        final phase = _liveCircadianPhase(data.user);
        final pageInfo = _pages[_tabIndex];

        final pageWidget = switch (_tabIndex) {
          0 => OverviewPage(
              data: data,
              onNavigateTab: (idx) => setState(() => _tabIndex = idx),
            ),
          1 => AnalyticsPage(data: data),
          2 => CoachSimulatorPage(data: data),
          3 => const SoundscapePage(),
          4 => HistoryPage(data: data),
          _ => ProfilePage(data: data),
        };

        if (isDesktop) {
          return Scaffold(
            body: AuroraBackground(
              child: Row(
                children: [
                  _DesktopSidebar(
                    data: data,
                    selectedIndex: _tabIndex,
                    highSugCount: highCount,
                    soundPlaying: soundPlaying,
                    onSelect: (i) => setState(() => _tabIndex = i),
                    onSignOut: () async {
                      await ref.read(soundscapeProvider.notifier).stop();
                      await ref.read(sleepRepositoryProvider).signOut();
                      if (context.mounted) context.go('/auth');
                    },
                  ),
                  Expanded(
                    child: Column(
                      children: [
                        _TopBar(
                          title: pageInfo.title,
                          subtitle: pageInfo.sub,
                          phaseLabel: phase.label,
                          phaseTone: phase.tone,
                          timerRunning: data.user.activeTimer != null,
                          timerText: _timerDisplay,
                          onOpenReport: () =>
                              showSleepReportModal(context, data),
                          onToggleTimer: () => _toggleTimer(data),
                          onLogSleep: () =>
                              showSleepLogModal(context, ref, user: data.user),
                        ),
                        Expanded(
                          child: SingleChildScrollView(
                            padding: const EdgeInsets.all(24),
                            child: pageWidget,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        }

        return Scaffold(
          appBar: AppBar(
            backgroundColor: AppColors.bgBase.withValues(alpha: 0.92),
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(pageInfo.title,
                    style: const TextStyle(
                        fontSize: 16.5, fontWeight: FontWeight.w800)),
                Text(
                  '${data.recoveryPlan.streak}-Night Streak • ${data.user.name}',
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 11.5),
                ),
              ],
            ),
            actions: [
              IconButton(
                tooltip: 'Sleep Report',
                onPressed: () => showSleepReportModal(context, data),
                icon: const Icon(Icons.picture_as_pdf_outlined, size: 20),
              ),
              IconButton(
                tooltip: data.user.activeTimer != null
                    ? 'Wake & Log ($_timerDisplay)'
                    : 'Start Bedtime Timer',
                onPressed: () => _toggleTimer(data),
                icon: Icon(
                  data.user.activeTimer != null
                      ? Icons.stop_circle
                      : Icons.bedtime_outlined,
                  color: data.user.activeTimer != null
                      ? AppColors.teal
                      : AppColors.indigo,
                ),
              ),
              IconButton(
                tooltip: 'Log Sleep',
                onPressed: () =>
                    showSleepLogModal(context, ref, user: data.user),
                icon: const Icon(Icons.add_circle, color: AppColors.teal),
              ),
              PopupMenuButton<String>(
                onSelected: (v) async {
                  if (v == 'admin') {
                    context.go('/admin-login');
                  } else if (v == 'logout') {
                    await ref.read(soundscapeProvider.notifier).stop();
                    await ref.read(sleepRepositoryProvider).signOut();
                    if (context.mounted) context.go('/auth');
                  }
                },
                itemBuilder: (ctx) => const [
                  PopupMenuItem(value: 'admin', child: Text('Admin Portal')),
                  PopupMenuItem(value: 'logout', child: Text('Sign Out')),
                ],
              ),
            ],
          ),
          body: AuroraBackground(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (data.user.activeTimer != null)
                    Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        color: AppColors.teal.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                            color: AppColors.teal.withValues(alpha: 0.4)),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('🛏 Bedtime Timer: $_timerDisplay',
                              style: const TextStyle(
                                  color: AppColors.teal,
                                  fontWeight: FontWeight.w700)),
                          TextButton(
                            onPressed: () => _toggleTimer(data),
                            child: const Text('Wake & Log'),
                          ),
                        ],
                      ),
                    ),
                  pageWidget,
                ],
              ),
            ),
          ),
          bottomNavigationBar: NavigationBar(
            backgroundColor: AppColors.bgBase,
            selectedIndex: _tabIndex,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: _pages
                .map(
                  (p) => NavigationDestination(
                    icon: Icon(p.icon, size: 20),
                    label: p.label,
                  ),
                )
                .toList(),
          ),
        );
      },
    );
  }
}

class _DesktopSidebar extends StatelessWidget {
  final DashboardBundle data;
  final int selectedIndex;
  final int highSugCount;
  final bool soundPlaying;
  final ValueChanged<int> onSelect;
  final VoidCallback onSignOut;

  const _DesktopSidebar({
    required this.data,
    required this.selectedIndex,
    required this.highSugCount,
    required this.soundPlaying,
    required this.onSelect,
    required this.onSignOut,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 262,
      decoration: BoxDecoration(
        color: AppColors.bgBase.withValues(alpha: 0.92),
        border: const Border(right: BorderSide(color: AppColors.borderSubtle)),
      ),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(11),
                  gradient: const LinearGradient(
                    colors: [AppColors.indigoStrong, AppColors.teal],
                  ),
                ),
                child: const Center(
                    child: Text('☾',
                        style: TextStyle(fontSize: 18, color: Colors.white))),
              ),
              const SizedBox(width: 10),
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('SleepTrack',
                      style:
                          TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                  Text('Cloud Synced',
                      style:
                          TextStyle(color: AppColors.textMuted, fontSize: 11.5)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppColors.bgCard,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.borderSubtle),
            ),
            child: Row(
              children: [
                const Text('🔥', style: TextStyle(fontSize: 20)),
                const SizedBox(width: 10),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${data.recoveryPlan.streak}-Night Streak',
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 13.5)),
                    const Text('Consistent morning check-ins',
                        style: TextStyle(
                            color: AppColors.textMuted, fontSize: 11)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: ListView.builder(
              itemCount: _HomeShellState._pages.length,
              itemBuilder: (context, idx) {
                final p = _HomeShellState._pages[idx];
                final active = idx == selectedIndex;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: InkWell(
                    onTap: () => onSelect(idx),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 11),
                      decoration: BoxDecoration(
                        color: active
                            ? AppColors.indigoStrong.withValues(alpha: 0.22)
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: active
                              ? AppColors.indigo.withValues(alpha: 0.45)
                              : Colors.transparent,
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(p.icon,
                              size: 18,
                              color: active
                                  ? AppColors.teal
                                  : AppColors.textSecondary),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              p.label,
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: active
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                                color: active
                                    ? AppColors.textPrimary
                                    : AppColors.textSecondary,
                              ),
                            ),
                          ),
                          if (idx == 2 && highSugCount > 0)
                            PillBadge(
                                text: '$highSugCount', tone: PillTone.rose),
                          if (idx == 3 && soundPlaying)
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                color: AppColors.teal,
                                shape: BoxShape.circle,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          const Divider(),
          const SizedBox(height: 8),
          Row(
            children: [
              CircleAvatar(
                radius: 17,
                backgroundColor: AppColors.indigoStrong,
                child: Text(
                  data.user.name.isNotEmpty
                      ? data.user.name[0].toUpperCase()
                      : 'U',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.w700),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(data.user.name,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 13)),
                    Text(
                      'Goal: ${(data.user.targetDurationMins / 60).toStringAsFixed(1)}h • Wake ${data.user.targetWaketime}',
                      style: const TextStyle(
                          color: AppColors.textMuted, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: onSignOut,
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  final String title;
  final String subtitle;
  final String phaseLabel;
  final PillTone phaseTone;
  final bool timerRunning;
  final String timerText;
  final VoidCallback onOpenReport;
  final VoidCallback onToggleTimer;
  final VoidCallback onLogSleep;

  const _TopBar({
    required this.title,
    required this.subtitle,
    required this.phaseLabel,
    required this.phaseTone,
    required this.timerRunning,
    required this.timerText,
    required this.onOpenReport,
    required this.onToggleTimer,
    required this.onLogSleep,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: AppColors.borderSubtle)),
      ),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 14,
        runSpacing: 10,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 10,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(title,
                      style: const TextStyle(
                          fontSize: 19, fontWeight: FontWeight.w800)),
                  PillBadge(text: phaseLabel, tone: phaseTone),
                ],
              ),
              Text(subtitle,
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 12.5)),
            ],
          ),
          Wrap(
            spacing: 10,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              OutlinedButton.icon(
                onPressed: onOpenReport,
                icon: const Icon(Icons.description_outlined, size: 16),
                label: const Text('Sleep Report'),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.bgCard,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: timerRunning
                        ? AppColors.teal.withValues(alpha: 0.6)
                        : AppColors.borderSubtle,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color:
                            timerRunning ? AppColors.teal : AppColors.textMuted,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(timerText,
                        style: const TextStyle(
                            fontSize: 12.5, fontWeight: FontWeight.w700)),
                    const SizedBox(width: 8),
                    TextButton(
                      onPressed: onToggleTimer,
                      child:
                          Text(timerRunning ? 'Wake & Log' : 'Start Bedtime'),
                    ),
                  ],
                ),
              ),
              ElevatedButton.icon(
                onPressed: onLogSleep,
                icon: const Icon(Icons.add, size: 17),
                label: const Text('Log Sleep'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
