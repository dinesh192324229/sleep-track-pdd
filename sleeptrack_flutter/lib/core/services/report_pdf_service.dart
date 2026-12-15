import 'dart:typed_data';
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import '../../data/models/sleep_log.dart';
import '../../data/models/sleep_metrics.dart';
import '../../data/models/suggestion_item.dart';
import '../../data/models/user_profile.dart';
import '../utils/time_utils.dart';

class ReportPdfService {
  ReportPdfService._();

  static Future<Uint8List> buildReportBytes({
    required UserProfile user,
    required DashboardMetrics metrics,
    required List<FactorCorrelation> correlations,
    required List<SuggestionItem> suggestions,
    required List<SleepLog> logs,
  }) async {
    final doc = pw.Document();
    final generated = DateFormat.yMMMd().format(DateTime.now());
    final topCorr = correlations.take(5).toList();
    final topSug =
        suggestions.where((s) => s.status != 'dismissed').take(4).toList();
    final recentLogs = logs.take(10).toList();

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(28),
        build: (context) => [
          pw.Container(
            padding: const pw.EdgeInsets.only(bottom: 12),
            decoration: const pw.BoxDecoration(
              border: pw.Border(
                bottom: pw.BorderSide(color: PdfColors.grey300, width: 1),
              ),
            ),
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Text(
                  'SleepTrack Clinical-Style Sleep Summary Report',
                  style: pw.TextStyle(
                    fontSize: 18,
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.indigo900,
                  ),
                ),
                pw.SizedBox(height: 4),
                pw.Text(
                  '${user.name} (${user.email}) | Generated $generated | '
                  'Goal: ${formatDurationMins(user.targetDurationMins)} '
                  '(${user.targetBedtime}-${user.targetWaketime})',
                  style: const pw.TextStyle(
                      fontSize: 10, color: PdfColors.grey700),
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 16),
          pw.Row(
            children: [
              _kpiBox('7-Day Score', '${metrics.avgScore}/100'),
              pw.SizedBox(width: 10),
              _kpiBox('Avg Sleep', formatDurationMins(metrics.avgDurationMins)),
              pw.SizedBox(width: 10),
              _kpiBox('Efficiency', '${metrics.avgEfficiency}%'),
              pw.SizedBox(width: 10),
              _kpiBox('Consistency', '${metrics.consistencyPct}%'),
            ],
          ),
          pw.SizedBox(height: 18),
          pw.Text(
            'Observed Habit Impacts',
            style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold),
          ),
          pw.SizedBox(height: 6),
          if (topCorr.isEmpty)
            pw.Text('Not enough varied logs yet to compute habit correlations.',
                style: const pw.TextStyle(fontSize: 10))
          else
            ...topCorr.map(
              (c) => pw.Padding(
                padding: const pw.EdgeInsets.only(bottom: 4),
                child: pw.Text(
                  '- ${c.label}: ${c.scoreDelta >= 0 ? '+' : ''}${c.scoreDelta} Sleep Score pts '
                  '(${c.durationDeltaMins >= 0 ? '+' : ''}${c.durationDeltaMins}m sleep)',
                  style: const pw.TextStyle(fontSize: 10),
                ),
              ),
            ),
          pw.SizedBox(height: 14),
          pw.Text(
            'Priority Improvement Actions',
            style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold),
          ),
          pw.SizedBox(height: 6),
          ...topSug.map(
            (s) => pw.Padding(
              padding: const pw.EdgeInsets.only(bottom: 4),
              child: pw.Text(
                '- ${s.title}: ${s.reason.replaceAll('—', '-').replaceAll('–', '-')}',
                style: const pw.TextStyle(fontSize: 10),
              ),
            ),
          ),
          if (recentLogs.isNotEmpty) ...[
            pw.SizedBox(height: 16),
            pw.Text(
              'Recent Sleep Sessions',
              style: pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold),
            ),
            pw.SizedBox(height: 6),
            pw.TableHelper.fromTextArray(
              headerStyle:
                  pw.TextStyle(fontWeight: pw.FontWeight.bold, fontSize: 9),
              cellStyle: const pw.TextStyle(fontSize: 9),
              headers: [
                'Date',
                'Window',
                'Actual',
                'Eff',
                'Score',
                'Mood',
              ],
              data: recentLogs
                  .map(
                    (l) => [
                      l.sleepDate,
                      '${l.bedtime}-${l.waketime}',
                      formatDurationMins(l.actualSleepMins),
                      '${l.sleepEfficiency}%',
                      '${l.sleepScore}',
                      l.mood,
                    ],
                  )
                  .toList(),
            ),
          ],
        ],
      ),
    );
    return doc.save();
  }

  static pw.Widget _kpiBox(String label, String value) {
    return pw.Expanded(
      child: pw.Container(
        padding: const pw.EdgeInsets.all(10),
        decoration: pw.BoxDecoration(
          border: pw.Border.all(color: PdfColors.grey300),
          borderRadius: pw.BorderRadius.circular(6),
        ),
        child: pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Text(label,
                style: const pw.TextStyle(
                    fontSize: 8.5, color: PdfColors.grey700)),
            pw.SizedBox(height: 3),
            pw.Text(value,
                style: pw.TextStyle(
                    fontSize: 13, fontWeight: pw.FontWeight.bold)),
          ],
        ),
      ),
    );
  }

  static Future<void> printOrSavePdf({
    required UserProfile user,
    required DashboardMetrics metrics,
    required List<FactorCorrelation> correlations,
    required List<SuggestionItem> suggestions,
    required List<SleepLog> logs,
  }) async {
    await Printing.layoutPdf(
      name: 'SleepTrack-Report-${user.name}.pdf',
      onLayout: (_) => buildReportBytes(
        user: user,
        metrics: metrics,
        correlations: correlations,
        suggestions: suggestions,
        logs: logs,
      ),
    );
  }
}
