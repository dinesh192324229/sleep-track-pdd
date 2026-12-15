import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';
import '../../core/constants/app_colors.dart';
import '../../core/services/report_pdf_service.dart';
import '../../core/utils/time_utils.dart';
import '../../core/widgets/pill_badge.dart';
import '../../shared/providers/app_providers.dart';

Future<void> showSleepReportModal(BuildContext context, DashboardBundle data) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => _SleepReportDialog(data: data),
  );
}

class _SleepReportDialog extends StatelessWidget {
  final DashboardBundle data;

  const _SleepReportDialog({required this.data});

  @override
  Widget build(BuildContext context) {
    final topCorr = data.correlations.take(4).toList();
    final topSug = data.suggestions
        .where((s) => s.status != 'dismissed')
        .take(3)
        .toList();

    return Dialog(
      backgroundColor: AppColors.bgBase,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: AppColors.borderSubtle),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 720, maxHeight: 720),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Clinical-Style Sleep Summary Report',
                          style: TextStyle(
                              fontSize: 18.5, fontWeight: FontWeight.w800),
                        ),
                        Text(
                          'Print or save as PDF for personal review',
                          style: TextStyle(
                              color: AppColors.textSecondary, fontSize: 12.5),
                        ),
                      ],
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () => ReportPdfService.printOrSavePdf(
                      user: data.user,
                      metrics: data.metrics,
                      correlations: data.correlations,
                      suggestions: data.suggestions,
                      logs: data.logs,
                    ),
                    icon: const Icon(Icons.picture_as_pdf, size: 16),
                    label: const Text('Save PDF'),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              const Divider(),
              const SizedBox(height: 12),
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'SleepTrack Summary Report — ${data.user.name}',
                        style: const TextStyle(
                            fontSize: 17, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Generated ${DateFormat.yMMMd().format(DateTime.now())} • '
                        'Goal: ${formatDurationMins(data.user.targetDurationMins)} '
                        '(${data.user.targetBedtime}–${data.user.targetWaketime})',
                        style: const TextStyle(
                            color: AppColors.textSecondary, fontSize: 12.5),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          SizedBox(
                            width: 150,
                            child: StatBox(
                                label: '7-Day Score',
                                value: '${data.metrics.avgScore}/100'),
                          ),
                          SizedBox(
                            width: 150,
                            child: StatBox(
                                label: 'Avg Sleep',
                                value: formatDurationMins(
                                    data.metrics.avgDurationMins)),
                          ),
                          SizedBox(
                            width: 150,
                            child: StatBox(
                                label: 'Efficiency',
                                value: '${data.metrics.avgEfficiency}%'),
                          ),
                          SizedBox(
                            width: 150,
                            child: StatBox(
                                label: 'Consistency',
                                value: '${data.metrics.consistencyPct}%'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      const Text('Observed Habit Impacts',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14.5)),
                      const SizedBox(height: 8),
                      if (topCorr.isEmpty)
                        const Text('• Not enough varied logs yet.',
                            style: TextStyle(
                                color: AppColors.textSecondary, fontSize: 13))
                      else
                        ...topCorr.map(
                          (c) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Text(
                              '• ${c.label}: ${c.scoreDelta >= 0 ? '+' : ''}${c.scoreDelta} Sleep Score pts '
                              '(${c.durationDeltaMins >= 0 ? '+' : ''}${c.durationDeltaMins}m sleep)',
                              style: const TextStyle(
                                  color: AppColors.textSecondary, fontSize: 13),
                            ),
                          ),
                        ),
                      const SizedBox(height: 16),
                      const Text('Priority Improvement Actions',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14.5)),
                      const SizedBox(height: 8),
                      ...topSug.map(
                        (s) => Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Text(
                            '• ${s.title}: ${s.reason}',
                            style: const TextStyle(
                                color: AppColors.textSecondary, fontSize: 13),
                          ),
                        ),
                      ),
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
