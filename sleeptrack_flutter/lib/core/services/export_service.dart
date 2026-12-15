import 'dart:convert';
import '../../data/models/sleep_log.dart';
import 'export_helper_stub.dart'
    if (dart.library.js_interop) 'export_helper_web.dart'
    if (dart.library.io) 'export_helper_io.dart';

class ExportService {
  ExportService._();

  static String buildCsv(List<SleepLog> logs) {
    const headers = [
      'sleep_date',
      'bedtime',
      'waketime',
      'actual_sleep_mins',
      'time_in_bed_mins',
      'sleep_efficiency',
      'latency_mins',
      'awakenings_count',
      'sleep_score',
      'restfulness',
      'mood',
      'deep_pct',
      'rem_pct',
      'light_pct',
      'room_temp',
      'noise_level',
      'notes',
    ];
    final rows = <String>[headers.join(',')];
    String esc(Object? v) => '"${(v ?? '').toString().replaceAll('"', '""')}"';
    for (final l in logs) {
      rows.add([
        l.sleepDate,
        l.bedtime,
        l.waketime,
        l.actualSleepMins,
        l.timeInBedMins,
        l.sleepEfficiency,
        l.latencyMins,
        l.awakeningsCount,
        l.sleepScore,
        l.restfulness,
        l.mood,
        l.deepPct,
        l.remPct,
        l.lightPct,
        l.roomTemp,
        l.noiseLevel,
        l.notes,
      ].map(esc).join(','));
    }
    return rows.join('\n');
  }

  static String buildJson(List<SleepLog> logs) {
    return const JsonEncoder.withIndent('  ').convert({
      'exportedAt': DateTime.now().toUtc().toIso8601String(),
      'logs': logs.map((l) => {'id': l.id, ...l.toMap()}).toList(),
    });
  }

  static Future<String> downloadCsv(List<SleepLog> logs) {
    return exportTextFile(
      filename: 'sleeptrack-history.csv',
      content: buildCsv(logs),
      mimeType: 'text/csv;charset=utf-8',
    );
  }

  static Future<String> downloadJson(List<SleepLog> logs) {
    return exportTextFile(
      filename: 'sleeptrack-history.json',
      content: buildJson(logs),
      mimeType: 'application/json;charset=utf-8',
    );
  }
}
