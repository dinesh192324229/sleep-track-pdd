import 'dart:math' as math;

int parseTimeToMinutes(String hhmm) {
  final parts = hhmm.trim().split(':');
  if (parts.length != 2) {
    throw FormatException('Invalid time "$hhmm". Expected HH:MM.');
  }
  final h = int.tryParse(parts[0]);
  final m = int.tryParse(parts[1]);
  if (h == null || m == null || h < 0 || h > 23 || m < 0 || m > 59) {
    throw FormatException('Time out of range "$hhmm".');
  }
  return h * 60 + m;
}

String formatMinutesToHHMM(num totalMinutes) {
  final norm = ((totalMinutes.round() % 1440) + 1440) % 1440;
  final h = norm ~/ 60;
  final m = norm % 60;
  return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}';
}

int computeTimeInBedMinutes(String bedtime, String waketime) {
  var diff = parseTimeToMinutes(waketime) - parseTimeToMinutes(bedtime);
  if (diff <= 0) diff += 1440;
  return diff;
}

int bedtimeToMidnightOffset(String bedtime) {
  final mins = parseTimeToMinutes(bedtime);
  return mins >= 720 ? mins - 1440 : mins;
}

String formatDurationMins(num mins) {
  final m = math.max(0, mins.round());
  final h = m ~/ 60;
  final rem = m % 60;
  return '${h}h ${rem.toString().padLeft(2, '0')}m';
}

String todayIsoDate() {
  final now = DateTime.now();
  return '${now.year.toString().padLeft(4, '0')}-'
      '${now.month.toString().padLeft(2, '0')}-'
      '${now.day.toString().padLeft(2, '0')}';
}

String isoDateOffset(int daysAgo) {
  final d = DateTime.now().subtract(Duration(days: daysAgo));
  return '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';
}

double clampDouble(double val, double minVal, double maxVal) {
  return math.max(minVal, math.min(maxVal, val));
}

int clampInt(int val, int minVal, int maxVal) {
  return math.max(minVal, math.min(maxVal, val));
}

double meanList(List<num> arr) {
  if (arr.isEmpty) return 0;
  return arr.fold<double>(0, (sum, x) => sum + x.toDouble()) / arr.length;
}

double stdDevList(List<num> arr) {
  if (arr.length < 2) return 0;
  final avg = meanList(arr);
  final variance =
      arr.fold<double>(0, (sum, x) => sum + math.pow(x - avg, 2)) / arr.length;
  return math.sqrt(variance);
}
