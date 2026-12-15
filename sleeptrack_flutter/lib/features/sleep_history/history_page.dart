import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/constants/app_colors.dart';
import '../../core/services/export_service.dart';
import '../../core/utils/time_utils.dart';
import '../../core/widgets/glass_card.dart';
import '../../core/widgets/pill_badge.dart';
import '../../data/models/sleep_log.dart';
import '../../shared/providers/app_providers.dart';
import '../reports/report_modal.dart';
import '../sleep_tracking/sleep_log_modal.dart';

class HistoryPage extends ConsumerStatefulWidget {
  final DashboardBundle data;

  const HistoryPage({super.key, required this.data});

  @override
  ConsumerState<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends ConsumerState<HistoryPage> {
  String _query = '';
  String? _dateFilter;

  Future<void> _pickDateFilter() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime.now().add(const Duration(days: 1)),
    );
    if (picked == null) return;
    setState(() {
      _dateFilter = '${picked.year.toString().padLeft(4, '0')}-'
          '${picked.month.toString().padLeft(2, '0')}-'
          '${picked.day.toString().padLeft(2, '0')}';
    });
  }

  Future<void> _export(String fmt) async {
    try {
      final msg = fmt == 'csv'
          ? await ExportService.downloadCsv(widget.data.logs)
          : await ExportService.downloadJson(widget.data.logs);
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(msg)));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Export failed: $e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.data;
    final q = _query.trim().toLowerCase();
    final filtered = d.logs.where((l) {
      final matchesDate = _dateFilter == null || l.sleepDate == _dateFilter;
      final matchesQ = q.isEmpty ||
          l.sleepDate.contains(q) ||
          l.mood.toLowerCase().contains(q) ||
          l.notes.toLowerCase().contains(q);
      return matchesDate && matchesQ;
    }).toList();

    final isWide = MediaQuery.sizeOf(context).width >= 880;

    return GlassCard(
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
                  Text('Sleep Session History',
                      style: TextStyle(
                          fontSize: 17, fontWeight: FontWeight.w700)),
                  Text(
                    'Review, edit, search, or export your complete sleep log',
                    style: TextStyle(
                        color: AppColors.textSecondary, fontSize: 12.5),
                  ),
                ],
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  SizedBox(
                    width: 220,
                    child: TextField(
                      decoration: const InputDecoration(
                        hintText: 'Search date, mood, or notes...',
                        prefixIcon: Icon(Icons.search, size: 18),
                        isDense: true,
                      ),
                      onChanged: (v) => setState(() => _query = v),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: _pickDateFilter,
                    icon: const Icon(Icons.calendar_today, size: 15),
                    label: Text(_dateFilter ?? 'Filter Date'),
                  ),
                  if (_dateFilter != null)
                    IconButton(
                      onPressed: () => setState(() => _dateFilter = null),
                      icon: const Icon(Icons.clear, size: 17),
                      tooltip: 'Clear date filter',
                    ),
                  OutlinedButton(
                    onPressed: () => _export('csv'),
                    child: const Text('Export CSV'),
                  ),
                  OutlinedButton(
                    onPressed: () => _export('json'),
                    child: const Text('Export JSON'),
                  ),
                  OutlinedButton(
                    onPressed: () => showSleepReportModal(context, d),
                    child: const Text('PDF Report'),
                  ),
                  TextButton(
                    onPressed: () async {
                      await ref
                          .read(sleepRepositoryProvider)
                          .resetDemoData(d.user.id, d.user);
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                              content: Text('Sample sleep dataset loaded')),
                        );
                      }
                    },
                    child: const Text('Seed Sample Data'),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (filtered.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 32),
              child: Center(
                child: Text(
                  'No matching sleep sessions found.',
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            )
          else if (isWide)
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                headingTextStyle: const TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
                columns: const [
                  DataColumn(label: Text('Date')),
                  DataColumn(label: Text('Window')),
                  DataColumn(label: Text('Actual Sleep')),
                  DataColumn(label: Text('Efficiency')),
                  DataColumn(label: Text('Score')),
                  DataColumn(label: Text('Stages (D/R/L)')),
                  DataColumn(label: Text('Factors')),
                  DataColumn(label: Text('Actions')),
                ],
                rows: filtered.map((l) => _buildDataRow(context, d, l)).toList(),
              ),
            )
          else
            Column(
              children:
                  filtered.map((l) => _buildMobileCard(context, d, l)).toList(),
            ),
        ],
      ),
    );
  }

  String _tagsText(SleepLog l) {
    final tags = <String>[
      if (l.factorExercise == 1) 'Ex',
      if (l.factorWindDown == 1) 'Wind',
      if (l.factorCaffeineLate == 1) 'Caf',
      if (l.factorScreenBeforeBed == 1) 'Screen',
      if (l.factorAlcohol == 1) 'Alc',
    ];
    return tags.isEmpty ? '—' : tags.join(', ');
  }

  DataRow _buildDataRow(
      BuildContext context, DashboardBundle d, SleepLog l) {
    final tone = l.sleepScore >= 80
        ? PillTone.teal
        : l.sleepScore >= 65
            ? PillTone.indigo
            : PillTone.rose;

    return DataRow(
      cells: [
        DataCell(Text(l.sleepDate,
            style: const TextStyle(fontWeight: FontWeight.w700))),
        DataCell(Text('${l.bedtime} – ${l.waketime}')),
        DataCell(Text(formatDurationMins(l.actualSleepMins))),
        DataCell(Text('${l.sleepEfficiency}%')),
        DataCell(PillBadge(text: '${l.sleepScore}', tone: tone)),
        DataCell(Text('${l.deepPct}% / ${l.remPct}% / ${l.lightPct}%',
            style: const TextStyle(color: AppColors.textSecondary))),
        DataCell(Text(_tagsText(l),
            style: const TextStyle(color: AppColors.textSecondary))),
        DataCell(
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextButton(
                onPressed: () => showSleepLogModal(context, ref,
                    user: d.user, existing: l),
                child: const Text('Edit'),
              ),
              TextButton(
                onPressed: () async {
                  await ref
                      .read(sleepRepositoryProvider)
                      .deleteLog(d.user.id, l.id);
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Sleep log deleted')),
                    );
                  }
                },
                child: const Text('Delete',
                    style: TextStyle(color: AppColors.rose)),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildMobileCard(
      BuildContext context, DashboardBundle d, SleepLog l) {
    final tone = l.sleepScore >= 80
        ? PillTone.teal
        : l.sleepScore >= 65
            ? PillTone.indigo
            : PillTone.rose;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.bgBase.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('${l.sleepDate} • ${l.bedtime}–${l.waketime}',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              PillBadge(text: 'Score ${l.sleepScore}', tone: tone),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Sleep: ${formatDurationMins(l.actualSleepMins)} • Eff: ${l.sleepEfficiency}% • Mood: ${l.mood}',
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
          ),
          const SizedBox(height: 4),
          Text(
            'Est. Stages: Deep ${l.deepPct}% / REM ${l.remPct}% / Light ${l.lightPct}% • Tags: ${_tagsText(l)}',
            style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
          ),
          if (l.notes.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('“${l.notes}”',
                style: const TextStyle(
                    color: AppColors.textSecondary, fontSize: 12)),
          ],
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(
                onPressed: () => showSleepLogModal(context, ref,
                    user: d.user, existing: l),
                child: const Text('Edit'),
              ),
              TextButton(
                onPressed: () =>
                    ref.read(sleepRepositoryProvider).deleteLog(d.user.id, l.id),
                child: const Text('Delete',
                    style: TextStyle(color: AppColors.rose)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
