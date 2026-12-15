import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import '../../data/models/sleep_log.dart';
import '../../data/models/sleep_metrics.dart';
import '../constants/app_colors.dart';
import '../utils/time_utils.dart';

class ReadinessRingsChart extends StatelessWidget {
  final int score;
  final double efficiency;
  final int consistency;
  final double size;

  const ReadinessRingsChart({
    super.key,
    required this.score,
    required this.efficiency,
    required this.consistency,
    this.size = 114,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _ReadinessRingsPainter(
          score: score.toDouble(),
          efficiency: efficiency,
          consistency: consistency.toDouble(),
        ),
        child: Center(
          child: Text(
            '$score',
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 18,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ),
    );
  }
}

class _ReadinessRingsPainter extends CustomPainter {
  final double score;
  final double efficiency;
  final double consistency;

  _ReadinessRingsPainter({
    required this.score,
    required this.efficiency,
    required this.consistency,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final scale = size.width / 112.0;
    final rings = [
      (r: 46.0 * scale, val: score.clamp(0, 100), color: AppColors.teal, w: 8.0 * scale),
      (r: 35.0 * scale, val: efficiency.clamp(0, 100), color: AppColors.indigo, w: 7.0 * scale),
      (r: 25.0 * scale, val: consistency.clamp(0, 100), color: AppColors.amber, w: 6.0 * scale),
    ];

    for (final ring in rings) {
      final trackPaint = Paint()
        ..color = AppColors.textSecondary.withValues(alpha: 0.14)
        ..style = PaintingStyle.stroke
        ..strokeWidth = ring.w;
      canvas.drawCircle(center, ring.r, trackPaint);

      final arcPaint = Paint()
        ..color = ring.color
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = ring.w;
      final sweep = (ring.val / 100.0) * 2 * math.pi;
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: ring.r),
        -math.pi / 2,
        sweep,
        false,
        arcPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _ReadinessRingsPainter oldDelegate) {
    return oldDelegate.score != score ||
        oldDelegate.efficiency != efficiency ||
        oldDelegate.consistency != consistency;
  }
}

class HypnogramChart extends StatefulWidget {
  final List<HypnogramSegment> segments;
  final SleepLog? log;
  final double height;

  const HypnogramChart({
    super.key,
    required this.segments,
    this.log,
    this.height = 210,
  });

  @override
  State<HypnogramChart> createState() => _HypnogramChartState();
}

class _HypnogramChartState extends State<HypnogramChart> {
  int? _selectedIndex;

  @override
  Widget build(BuildContext context) {
    if (widget.segments.isEmpty) {
      return SizedBox(
        height: widget.height,
        child: const Center(
          child: Text(
            'Log a night of sleep to visualize your estimated ultradian sleep stages.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    final seg = _selectedIndex != null && _selectedIndex! < widget.segments.length
        ? widget.segments[_selectedIndex!]
        : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (seg != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: AppColors.bgElevated,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.borderGlow),
              ),
              child: Text(
                '${seg.stage} (Estimated) • ${seg.startTime} → ${seg.endTime} (${seg.durationMins} min)',
                style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w600),
              ),
            ),
          ),
        LayoutBuilder(
          builder: (context, constraints) {
            return GestureDetector(
              onTapDown: (details) => _selectAt(details.localPosition.dx, constraints.maxWidth),
              onHorizontalDragUpdate: (details) =>
                  _selectAt(details.localPosition.dx, constraints.maxWidth),
              child: SizedBox(
                width: constraints.maxWidth,
                height: widget.height,
                child: CustomPaint(
                  painter: _HypnogramPainter(
                    segments: widget.segments,
                    selectedIndex: _selectedIndex,
                  ),
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            _LegendItem(
                color: AppColors.teal,
                label: 'Deep ${widget.log?.deepPct ?? '--'}%'),
            _LegendItem(
                color: AppColors.violet,
                label: 'REM ${widget.log?.remPct ?? '--'}%'),
            _LegendItem(
                color: AppColors.sky,
                label: 'Light ${widget.log?.lightPct ?? '--'}%'),
            const _LegendItem(
                color: AppColors.rose, label: 'Awake / Latency'),
          ],
        ),
      ],
    );
  }

  void _selectAt(double dx, double width) {
    const leftPad = 52.0;
    const rightPad = 14.0;
    final plotW = math.max(1.0, width - leftPad - rightPad);
    final totalDur = widget.segments.last.endOffset;
    if (totalDur <= 0) return;
    final frac = ((dx - leftPad) / plotW).clamp(0.0, 1.0);
    final targetOffset = frac * totalDur;
    final idx = widget.segments.indexWhere(
        (s) => targetOffset >= s.startOffset && targetOffset <= s.endOffset);
    setState(() {
      _selectedIndex = idx == -1 ? widget.segments.length - 1 : idx;
    });
  }
}

class _HypnogramPainter extends CustomPainter {
  final List<HypnogramSegment> segments;
  final int? selectedIndex;

  _HypnogramPainter({required this.segments, this.selectedIndex});

  @override
  void paint(Canvas canvas, Size size) {
    const padLeft = 52.0;
    const padRight = 14.0;
    const padTop = 16.0;
    const padBottom = 28.0;
    final plotW = math.max(1.0, size.width - padLeft - padRight);
    final plotH = math.max(1.0, size.height - padTop - padBottom);

    final stages = {
      'Awake': (y: padTop + plotH * 0.08, color: AppColors.rose),
      'REM': (y: padTop + plotH * 0.34, color: AppColors.violet),
      'Light': (y: padTop + plotH * 0.62, color: AppColors.sky),
      'Deep': (y: padTop + plotH * 0.90, color: AppColors.teal),
    };

    for (final entry in stages.entries) {
      final y = entry.value.y;
      final gridPaint = Paint()
        ..color = AppColors.textSecondary.withValues(alpha: 0.14)
        ..strokeWidth = 1;
      canvas.drawLine(
          Offset(padLeft, y), Offset(size.width - padRight, y), gridPaint);

      final tp = TextPainter(
        text: TextSpan(
          text: entry.key,
          style: TextStyle(
            color: entry.value.color,
            fontSize: 10.5,
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(padLeft - tp.width - 8, y - tp.height / 2));
    }

    final totalDur = segments.last.endOffset <= 0 ? 1.0 : segments.last.endOffset;
    double xOf(double off) => padLeft + (off / totalDur) * plotW;

    final path = Path();
    for (var i = 0; i < segments.length; i++) {
      final seg = segments[i];
      final x1 = xOf(seg.startOffset);
      final x2 = xOf(seg.endOffset);
      final cfg = stages[seg.stage] ?? stages['Light']!;
      if (i == 0) {
        path.moveTo(x1, cfg.y);
      } else {
        path.lineTo(x1, cfg.y);
      }
      path.lineTo(x2, cfg.y);
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = AppColors.textSecondary.withValues(alpha: 0.35)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );

    for (var i = 0; i < segments.length; i++) {
      final seg = segments[i];
      final x1 = xOf(seg.startOffset);
      final x2 = xOf(seg.endOffset);
      final w = math.max(2.0, x2 - x1);
      final cfg = stages[seg.stage] ?? stages['Light']!;
      final isSelected = selectedIndex == i;

      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(x1, cfg.y - 8, w, 16),
        const Radius.circular(3),
      );
      canvas.drawRRect(
        rect,
        Paint()..color = cfg.color.withValues(alpha: isSelected ? 0.55 : 0.28),
      );
      canvas.drawLine(
        Offset(x1, cfg.y),
        Offset(x2, cfg.y),
        Paint()
          ..color = cfg.color
          ..strokeWidth = isSelected ? 4.0 : 3.0
          ..strokeCap = StrokeCap.round,
      );
    }

    for (final frac in [0.0, 0.25, 0.5, 0.75, 1.0]) {
      final idx = math.min(
          segments.length - 1, (frac * (segments.length - 1)).floor());
      final label =
          frac == 1.0 ? segments.last.endTime : segments[idx].startTime;
      final x = padLeft + frac * plotW;
      final tp = TextPainter(
        text: TextSpan(
          text: label,
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 10),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      final dx = (x - tp.width / 2).clamp(padLeft, size.width - tp.width);
      tp.paint(canvas, Offset(dx, size.height - tp.height - 2));
    }
  }

  @override
  bool shouldRepaint(covariant _HypnogramPainter oldDelegate) {
    return oldDelegate.segments != segments ||
        oldDelegate.selectedIndex != selectedIndex;
  }
}

class CircadianDialChart extends StatelessWidget {
  final List<CircadianAnchor> schedule;
  final String targetBedtime;
  final String targetWaketime;

  const CircadianDialChart({
    super.key,
    required this.schedule,
    required this.targetBedtime,
    required this.targetWaketime,
  });

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 20,
      runSpacing: 16,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        SizedBox(
          width: 205,
          height: 205,
          child: CustomPaint(
            painter: _CircadianDialPainter(
              schedule: schedule,
              targetBedtime: targetBedtime,
              targetWaketime: targetWaketime,
            ),
          ),
        ),
        ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 210, maxWidth: 320),
          child: Column(
            children: schedule
                .map(
                  (item) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      children: [
                        Container(
                          width: 9,
                          height: 9,
                          decoration: BoxDecoration(
                            color: Color(item.colorValue),
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            item.label,
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                            ),
                          ),
                        ),
                        Text(
                          item.time,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                )
                .toList(),
          ),
        ),
      ],
    );
  }
}

class _CircadianDialPainter extends CustomPainter {
  final List<CircadianAnchor> schedule;
  final String targetBedtime;
  final String targetWaketime;

  _CircadianDialPainter({
    required this.schedule,
    required this.targetBedtime,
    required this.targetWaketime,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final r = size.width * 0.37;

    double toRad(num mins) => ((mins / 1440.0) * 2 * math.pi) - math.pi / 2;
    Offset pt(num mins, [double rad = -1]) {
      final rr = rad < 0 ? r : rad;
      return Offset(
        center.dx + rr * math.cos(toRad(mins)),
        center.dy + rr * math.sin(toRad(mins)),
      );
    }

    canvas.drawCircle(
      center,
      r,
      Paint()
        ..color = AppColors.textSecondary.withValues(alpha: 0.14)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 14,
    );

    final bedM = parseTimeToMinutes(targetBedtime);
    final wakeM = parseTimeToMinutes(targetWaketime);
    final span = (wakeM - bedM + 1440) % 1440;
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: r),
      toRad(bedM),
      (span / 1440.0) * 2 * math.pi,
      false,
      Paint()
        ..color = AppColors.indigo.withValues(alpha: 0.55)
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 14,
    );

    final labels = [
      (text: '00:00', offset: Offset(center.dx, 10)),
      (text: '06', offset: Offset(size.width - 14, center.dy)),
      (text: '12:00', offset: Offset(center.dx, size.height - 10)),
      (text: '18', offset: Offset(14, center.dy)),
    ];
    for (final l in labels) {
      final tp = TextPainter(
        text: TextSpan(
          text: l.text,
          style: const TextStyle(color: AppColors.textMuted, fontSize: 10),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, l.offset - Offset(tp.width / 2, tp.height / 2));
    }

    final now = DateTime.now();
    final nowMins = now.hour * 60 + now.minute;
    final nowPt = pt(nowMins, r - 12);
    canvas.drawLine(
      center,
      nowPt,
      Paint()
        ..color = AppColors.teal
        ..strokeWidth = 2.2
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(center, 4, Paint()..color = AppColors.teal);

    final nowLabel =
        'Now ${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
    final nowTp = TextPainter(
      text: TextSpan(
        text: nowLabel,
        style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 11,
            fontWeight: FontWeight.w700),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    nowTp.paint(canvas, Offset(center.dx - nowTp.width / 2, center.dy + 14));

    for (final item in schedule) {
      final p = pt(item.minutes);
      canvas.drawCircle(p, 5.5, Paint()..color = Color(item.colorValue));
      canvas.drawCircle(
        p,
        5.5,
        Paint()
          ..color = AppColors.bgDeep
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _CircadianDialPainter oldDelegate) {
    return oldDelegate.targetBedtime != targetBedtime ||
        oldDelegate.targetWaketime != targetWaketime ||
        oldDelegate.schedule != schedule;
  }
}

class SleepTrendChart extends StatefulWidget {
  final List<SleepLog> logs;
  final int targetDurationMins;
  final int days;
  final double height;

  const SleepTrendChart({
    super.key,
    required this.logs,
    required this.targetDurationMins,
    this.days = 7,
    this.height = 220,
  });

  @override
  State<SleepTrendChart> createState() => _SleepTrendChartState();
}

class _SleepTrendChartState extends State<SleepTrendChart> {
  int? _selectedIndex;

  @override
  Widget build(BuildContext context) {
    final slice = widget.logs.take(widget.days).toList().reversed.toList();
    if (slice.isEmpty) {
      return SizedBox(
        height: widget.height,
        child: const Center(
          child: Text(
            'Log your first night of sleep to visualize trends.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
          ),
        ),
      );
    }

    final sel = _selectedIndex != null && _selectedIndex! < slice.length
        ? slice[_selectedIndex!]
        : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (sel != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: AppColors.bgElevated,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.borderGlow),
              ),
              child: Text(
                '${sel.sleepDate}: ${formatDurationMins(sel.actualSleepMins)} '
                '(${sel.bedtime}–${sel.waketime}) • Score ${sel.sleepScore}/100 • Eff ${sel.sleepEfficiency}%',
                style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w600),
              ),
            ),
          ),
        LayoutBuilder(
          builder: (context, constraints) {
            return GestureDetector(
              onTapDown: (d) {
                const padLeft = 36.0;
                const padRight = 32.0;
                final plotW = math.max(1.0, constraints.maxWidth - padLeft - padRight);
                final idx = (((d.localPosition.dx - padLeft) / plotW) * slice.length)
                    .floor()
                    .clamp(0, slice.length - 1);
                setState(() => _selectedIndex = idx);
              },
              child: SizedBox(
                width: constraints.maxWidth,
                height: widget.height,
                child: CustomPaint(
                  painter: _SleepTrendPainter(
                    slice: slice,
                    targetDurationMins: widget.targetDurationMins,
                    selectedIndex: _selectedIndex,
                  ),
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            const _LegendItem(color: AppColors.indigo, label: 'Sleep Hours (Bars)'),
            const _LegendItem(color: AppColors.amber, label: 'Sleep Score (Line)'),
            _LegendItem(
                color: AppColors.teal,
                label: 'Target Goal (${formatDurationMins(widget.targetDurationMins)})'),
          ],
        ),
      ],
    );
  }
}

class _SleepTrendPainter extends CustomPainter {
  final List<SleepLog> slice;
  final int targetDurationMins;
  final int? selectedIndex;

  _SleepTrendPainter({
    required this.slice,
    required this.targetDurationMins,
    this.selectedIndex,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const padLeft = 36.0;
    const padRight = 32.0;
    const padTop = 16.0;
    const padBottom = 26.0;
    final plotW = math.max(1.0, size.width - padLeft - padRight);
    final plotH = math.max(1.0, size.height - padTop - padBottom);

    final maxSleep = slice.fold<int>(
        0, (m, l) => math.max(m, l.actualSleepMins));
    final maxHours = math.max(10, (maxSleep / 60.0).ceil());

    double yHours(num mins) =>
        padTop + plotH - (mins / (maxHours * 60.0)) * plotH;
    double yScore(num score) => padTop + plotH - (score / 100.0) * plotH;

    for (final h in [2, 4, 6, 8, 10].where((h) => h <= maxHours)) {
      final y = yHours(h * 60);
      canvas.drawLine(
        Offset(padLeft, y),
        Offset(size.width - padRight, y),
        Paint()..color = AppColors.textSecondary.withValues(alpha: 0.12),
      );
      final tp = TextPainter(
        text: TextSpan(
          text: '${h}h',
          style: const TextStyle(color: AppColors.textMuted, fontSize: 10),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(padLeft - tp.width - 6, y - tp.height / 2));
    }

    final targetY = yHours(targetDurationMins).clamp(padTop, padTop + plotH);
    _drawDashedLine(
      canvas,
      Offset(padLeft, targetY),
      Offset(size.width - padRight, targetY),
      Paint()
        ..color = AppColors.teal.withValues(alpha: 0.85)
        ..strokeWidth = 1.5,
    );
    final goalTp = TextPainter(
      text: const TextSpan(
        text: 'Goal',
        style: TextStyle(color: AppColors.teal, fontSize: 10),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    goalTp.paint(
        canvas, Offset(size.width - padRight + 4, targetY - goalTp.height / 2));

    final step = plotW / slice.length;
    final barW = math.max(8.0, math.min(28.0, step * 0.52));

    final linePath = Path();
    for (var i = 0; i < slice.length; i++) {
      final l = slice[i];
      final x = padLeft + i * step + (step - barW) / 2;
      final y = yHours(l.actualSleepMins);
      final barH = math.max(4.0, padTop + plotH - y);
      final fill = l.sleepScore >= 80
          ? AppColors.teal
          : l.sleepScore >= 65
              ? AppColors.indigo
              : AppColors.rose;
      final isSel = selectedIndex == i;

      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x, y, barW, barH),
          const Radius.circular(5),
        ),
        Paint()..color = fill.withValues(alpha: isSel ? 0.88 : 0.58),
      );

      final showLabel = slice.length <= 14 || i % 2 == 0;
      if (showLabel && l.sleepDate.length >= 5) {
        final dateLabel = l.sleepDate.substring(5);
        final tp = TextPainter(
          text: TextSpan(
            text: dateLabel,
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 9.5),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        tp.paint(
          canvas,
          Offset(x + barW / 2 - tp.width / 2, size.height - tp.height - 2),
        );
      }

      final cx = padLeft + i * step + step / 2;
      final cy = yScore(l.sleepScore);
      if (i == 0) {
        linePath.moveTo(cx, cy);
      } else {
        linePath.lineTo(cx, cy);
      }
    }

    canvas.drawPath(
      linePath,
      Paint()
        ..color = AppColors.amber
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4,
    );

    for (var i = 0; i < slice.length; i++) {
      final cx = padLeft + i * step + step / 2;
      final cy = yScore(slice[i].sleepScore);
      canvas.drawCircle(
        Offset(cx, cy),
        selectedIndex == i ? 6.0 : 4.2,
        Paint()..color = AppColors.amber,
      );
      canvas.drawCircle(
        Offset(cx, cy),
        selectedIndex == i ? 6.0 : 4.2,
        Paint()
          ..color = AppColors.bgDeep
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _SleepTrendPainter oldDelegate) {
    return oldDelegate.slice != slice ||
        oldDelegate.targetDurationMins != targetDurationMins ||
        oldDelegate.selectedIndex != selectedIndex;
  }
}

class SleepArchitectureChart extends StatelessWidget {
  final List<SleepLog> logs;
  final double height;

  const SleepArchitectureChart({
    super.key,
    required this.logs,
    this.height = 205,
  });

  @override
  Widget build(BuildContext context) {
    final slice = logs.take(10).toList().reversed.toList();
    if (slice.isEmpty) {
      return SizedBox(
        height: height,
        child: const Center(
          child: Text('No sleep logs available yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: double.infinity,
          height: height,
          child: CustomPaint(painter: _ArchitecturePainter(slice: slice)),
        ),
        const SizedBox(height: 8),
        const Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            _LegendItem(color: AppColors.teal, label: 'Deep (Restorative)'),
            _LegendItem(color: AppColors.violet, label: 'REM (Memory/Mood)'),
            _LegendItem(color: AppColors.sky, label: 'Light Sleep'),
          ],
        ),
      ],
    );
  }
}

class _ArchitecturePainter extends CustomPainter {
  final List<SleepLog> slice;

  _ArchitecturePainter({required this.slice});

  @override
  void paint(Canvas canvas, Size size) {
    const padLeft = 36.0;
    const padRight = 12.0;
    const padTop = 12.0;
    const padBottom = 26.0;
    final plotW = math.max(1.0, size.width - padLeft - padRight);
    final plotH = math.max(1.0, size.height - padTop - padBottom);

    for (final entry in [('100%', padTop), ('50%', padTop + plotH / 2), ('0%', padTop + plotH)]) {
      final tp = TextPainter(
        text: TextSpan(
          text: entry.$1,
          style: const TextStyle(color: AppColors.textMuted, fontSize: 10),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(padLeft - tp.width - 6, entry.$2 - tp.height / 2));
    }

    final step = plotW / slice.length;
    final barW = math.max(12.0, math.min(32.0, step * 0.56));

    for (var i = 0; i < slice.length; i++) {
      final l = slice[i];
      final x = padLeft + i * step + (step - barW) / 2;
      final deepH = (l.deepPct / 100.0) * plotH;
      final remH = (l.remPct / 100.0) * plotH;
      final lightH = math.max(0.0, plotH - deepH - remH);

      final yLight = padTop;
      final yRem = yLight + lightH;
      final yDeep = yRem + remH;

      canvas.drawRRect(
        RRect.fromRectAndRadius(
            Rect.fromLTWH(x, yLight, barW, lightH), const Radius.circular(2)),
        Paint()..color = AppColors.sky.withValues(alpha: 0.48),
      );
      canvas.drawRect(
        Rect.fromLTWH(x, yRem, barW, remH),
        Paint()..color = AppColors.violet,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
            Rect.fromLTWH(x, yDeep, barW, deepH), const Radius.circular(2)),
        Paint()..color = AppColors.teal,
      );

      if (l.sleepDate.length >= 5) {
        final tp = TextPainter(
          text: TextSpan(
            text: l.sleepDate.substring(5),
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 9.5),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        tp.paint(
            canvas,
            Offset(
                x + barW / 2 - tp.width / 2, size.height - tp.height - 2));
      }
    }
  }

  @override
  bool shouldRepaint(covariant _ArchitecturePainter oldDelegate) =>
      oldDelegate.slice != slice;
}

class ConsistencyChart extends StatelessWidget {
  final List<SleepLog> logs;
  final String targetBedtime;
  final String targetWaketime;
  final double height;

  const ConsistencyChart({
    super.key,
    required this.logs,
    required this.targetBedtime,
    required this.targetWaketime,
    this.height = 205,
  });

  @override
  Widget build(BuildContext context) {
    final slice = logs.take(10).toList().reversed.toList();
    if (slice.isEmpty) {
      return SizedBox(
        height: height,
        child: const Center(
          child: Text('No sleep logs available yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 13)),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: double.infinity,
          height: height,
          child: CustomPaint(
            painter: _ConsistencyPainter(
              slice: slice,
              targetBedtime: targetBedtime,
              targetWaketime: targetWaketime,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            _LegendItem(
                color: AppColors.teal,
                label: 'Target Bedtime ($targetBedtime)'),
            _LegendItem(
                color: AppColors.amber,
                label: 'Target Wake ($targetWaketime)'),
          ],
        ),
      ],
    );
  }
}

class _ConsistencyPainter extends CustomPainter {
  final List<SleepLog> slice;
  final String targetBedtime;
  final String targetWaketime;

  _ConsistencyPainter({
    required this.slice,
    required this.targetBedtime,
    required this.targetWaketime,
  });

  double _offsetFrom20(String hhmm) {
    var total = parseTimeToMinutes(hhmm);
    if (total < 720) total += 1440;
    return (total - 1200).toDouble();
  }

  @override
  void paint(Canvas canvas, Size size) {
    const padLeft = 44.0;
    const padRight = 12.0;
    const padTop = 12.0;
    const padBottom = 26.0;
    final plotW = math.max(1.0, size.width - padLeft - padRight);
    final plotH = math.max(1.0, size.height - padTop - padBottom);
    const maxSpan = 840.0;

    double yPos(double offset) =>
        padTop + (offset / maxSpan).clamp(0.0, 1.0) * plotH;

    const hourMarks = [
      (label: '21:00', off: 60.0),
      (label: '00:00', off: 240.0),
      (label: '03:00', off: 420.0),
      (label: '06:00', off: 600.0),
      (label: '09:00', off: 780.0),
    ];

    for (final m in hourMarks) {
      final y = yPos(m.off);
      canvas.drawLine(
        Offset(padLeft, y),
        Offset(size.width - padRight, y),
        Paint()..color = AppColors.textSecondary.withValues(alpha: 0.12),
      );
      final tp = TextPainter(
        text: TextSpan(
          text: m.label,
          style: const TextStyle(color: AppColors.textMuted, fontSize: 10),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(padLeft - tp.width - 6, y - tp.height / 2));
    }

    final targetBedY = yPos(_offsetFrom20(targetBedtime));
    final targetWakeY = yPos(_offsetFrom20(targetWaketime));

    _drawDashedLine(
      canvas,
      Offset(padLeft, targetBedY),
      Offset(size.width - padRight, targetBedY),
      Paint()
        ..color = AppColors.teal.withValues(alpha: 0.75)
        ..strokeWidth = 1.4,
    );
    _drawDashedLine(
      canvas,
      Offset(padLeft, targetWakeY),
      Offset(size.width - padRight, targetWakeY),
      Paint()
        ..color = AppColors.amber.withValues(alpha: 0.75)
        ..strokeWidth = 1.4,
    );

    final step = plotW / slice.length;
    final barW = math.max(10.0, math.min(26.0, step * 0.5));

    for (var i = 0; i < slice.length; i++) {
      final l = slice[i];
      final x = padLeft + i * step + (step - barW) / 2;
      final y1 = yPos(_offsetFrom20(l.bedtime));
      final y2 = yPos(_offsetFrom20(l.waketime));
      final barH = math.max(8.0, y2 - y1);
      final rrect = RRect.fromRectAndRadius(
        Rect.fromLTWH(x, y1, barW, barH),
        const Radius.circular(6),
      );
      canvas.drawRRect(
        rrect,
        Paint()..color = AppColors.indigo.withValues(alpha: 0.65),
      );
      canvas.drawRRect(
        rrect,
        Paint()
          ..color = AppColors.violet
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1,
      );

      if (l.sleepDate.length >= 5) {
        final tp = TextPainter(
          text: TextSpan(
            text: l.sleepDate.substring(5),
            style:
                const TextStyle(color: AppColors.textSecondary, fontSize: 9.5),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        tp.paint(
            canvas,
            Offset(
                x + barW / 2 - tp.width / 2, size.height - tp.height - 2));
      }
    }
  }

  @override
  bool shouldRepaint(covariant _ConsistencyPainter oldDelegate) =>
      oldDelegate.slice != slice ||
      oldDelegate.targetBedtime != targetBedtime ||
      oldDelegate.targetWaketime != targetWaketime;
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 9,
          height: 9,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 11.5),
        ),
      ],
    );
  }
}

void _drawDashedLine(Canvas canvas, Offset p1, Offset p2, Paint paint) {
  const dashWidth = 5.0;
  const dashSpace = 4.0;
  var x = p1.dx;
  while (x < p2.dx) {
    final endX = math.min(x + dashWidth, p2.dx);
    canvas.drawLine(Offset(x, p1.dy), Offset(endX, p2.dy), paint);
    x += dashWidth + dashSpace;
  }
}
