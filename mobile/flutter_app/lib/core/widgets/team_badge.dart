import 'package:flutter/material.dart';
import '../constants/countries.dart';

class TeamBadge extends StatelessWidget {
  const TeamBadge({
    super.key,
    required this.code,
    this.countryCode,
    this.size = 40,
  });

  final String code;
  final String? countryCode;
  final double size;

  static Color colorForCode(String code) {
    const known = {
      'IND': Color(0xFF1D4ED8),
      'AUS': Color(0xFFD97706),
      'MI': Color(0xFF0369A1),
      'CSK': Color(0xFFCA8A04),
      'ENG': Color(0xFFBE123C),
      'SA': Color(0xFF047857),
      'NZ': Color(0xFF334155),
      'PAK': Color(0xFF15803D),
      'SL': Color(0xFF1E3A8A),
      'BAN': Color(0xFF065F46),
      'AFG': Color(0xFF1D4ED8),
      'WI': Color(0xFF881337),
    };
    final upper = code.toUpperCase();
    if (known.containsKey(upper)) return known[upper]!;
    final hash = upper.codeUnits.fold<int>(0, (acc, v) => acc + v * 31);
    const fallbackPalette = [
      Color(0xFF0F766E),
      Color(0xFF4338CA),
      Color(0xFFB45309),
      Color(0xFF9F1239),
      Color(0xFF1E40AF),
    ];
    return fallbackPalette[hash % fallbackPalette.length];
  }

  @override
  Widget build(BuildContext context) {
    final upper = code.toUpperCase();
    final country = CountryCatalog.resolve(countryCode ?? upper);
    final primary = colorForCode(upper);
    return Semantics(
      label: country != null ? '${country.name} ($upper)' : 'Team $upper',
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [primary, Color.lerp(primary, Colors.black, 0.28)!],
          ),
          borderRadius: BorderRadius.circular(size * 0.28),
          border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
        ),
        child: country != null && country.flagEmoji.isNotEmpty
            ? Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(country.flagEmoji, style: TextStyle(fontSize: size * 0.38, height: 1.0)),
                  Text(
                    upper,
                    style: TextStyle(color: Colors.white, fontSize: size * 0.21, fontWeight: FontWeight.w800, height: 1.15),
                  ),
                ],
              )
            : Text(
                upper,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: size * 0.29,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.4,
                ),
              ),
      ),
    );
  }
}
