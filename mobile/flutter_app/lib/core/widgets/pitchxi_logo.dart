import 'package:flutter/material.dart';
import '../../app/theme/app_theme.dart';

/// Minimal PitchXI brand badge + optional wordmark rendered as resolution-independent vectors.
class PitchXiLogo extends StatelessWidget {
  const PitchXiLogo({
    super.key,
    this.size = 44,
    this.showWordmark = true,
  });

  final double size;
  final bool showWordmark;

  static const _badgeBg = Color(0xFF0E1726);

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: _badgeBg,
            borderRadius: BorderRadius.circular(size * 0.26),
            border: Border.all(color: c.border),
          ),
          clipBehavior: Clip.antiAlias,
          child: const PitchXiMark(),
        ),
        if (showWordmark) ...[
          const SizedBox(width: 10),
          RichText(
            text: TextSpan(
              style: TextStyle(
                fontSize: size * 0.50,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.5,
                color: c.textPrimary,
              ),
              children: [
                const TextSpan(text: 'Pitch'),
                TextSpan(text: 'XI', style: TextStyle(color: c.brandGreen)),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

/// Core 3-element geometric monogram: crossed X, emerald wicket I, and gold ball dot.
class PitchXiMark extends StatelessWidget {
  const PitchXiMark({super.key, this.scale = 1.12});

  final double scale;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(painter: _MinimalMarkPainter(scale: scale));
  }
}

class _MinimalMarkPainter extends CustomPainter {
  const _MinimalMarkPainter({required this.scale});

  final double scale;

  @override
  void paint(Canvas canvas, Size size) {
    // Expand slightly around center when used in compact 30-44px headers while keeping launcher safe-zone geometry identical.
    final cx = size.width / 2;
    final cy = size.height / 2;
    canvas.save();
    canvas.translate(cx, cy);
    canvas.scale(scale);
    canvas.translate(-cx, -cy);

    final w = size.width;
    final h = size.height;
    final stroke = w * 0.082;

    final xPaint = Paint()
      ..color = const Color(0xFFF8FAFC)
      ..strokeCap = StrokeCap.round
      ..strokeWidth = stroke
      ..style = PaintingStyle.stroke;

    final xLeft = w * 0.305;
    final xRight = w * 0.527;
    final yTop = h * 0.320;
    final yBot = h * 0.680;
    canvas.drawLine(Offset(xLeft, yTop), Offset(xRight, yBot), xPaint);
    canvas.drawLine(Offset(xRight, yTop), Offset(xLeft, yBot), xPaint);

    final iPaint = Paint()
      ..color = const Color(0xFF18C78A)
      ..strokeCap = StrokeCap.round
      ..strokeWidth = stroke
      ..style = PaintingStyle.stroke;

    final iX = w * 0.689;
    final iTop = h * 0.456;
    canvas.drawLine(Offset(iX, iTop), Offset(iX, yBot), iPaint);

    final dotPaint = Paint()..color = const Color(0xFFFFB547);
    canvas.drawCircle(Offset(iX, h * 0.325), w * 0.046, dotPaint);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _MinimalMarkPainter old) => old.scale != scale;
}
