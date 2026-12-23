import 'package:flutter/material.dart';

@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.background,
    required this.surface,
    required this.surfaceAlt,
    required this.border,
    required this.textPrimary,
    required this.textMuted,
    required this.brandGreen,
    required this.brandGreenSoft,
    required this.gold,
    required this.goldSoft,
    required this.danger,
    required this.dangerSoft,
    required this.pitchOuter,
    required this.pitchInner,
  });

  final Color background;
  final Color surface;
  final Color surfaceAlt;
  final Color border;
  final Color textPrimary;
  final Color textMuted;
  final Color brandGreen;
  final Color brandGreenSoft;
  final Color gold;
  final Color goldSoft;
  final Color danger;
  final Color dangerSoft;
  final Color pitchOuter;
  final Color pitchInner;

  static const dark = AppColors(
    background: Color(0xFF0B111A),
    surface: Color(0xFF131D2D),
    surfaceAlt: Color(0xFF1B283D),
    border: Color(0xFF24344C),
    textPrimary: Color(0xFFF3F6FA),
    textMuted: Color(0xFF8A9AB0),
    brandGreen: Color(0xFF18C78A),
    brandGreenSoft: Color(0x2218C78A),
    gold: Color(0xFFFFB547),
    goldSoft: Color(0x26FFB547),
    danger: Color(0xFFE65353),
    dangerSoft: Color(0x24E65353),
    pitchOuter: Color(0xFF0E3A2A),
    pitchInner: Color(0xFF16573E),
  );

  static const light = AppColors(
    background: Color(0xFFFFFFFF),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFF3F6FA),
    border: Color(0xFFE2E8F0),
    textPrimary: Color(0xFF131B26),
    textMuted: Color(0xFF5F6E82),
    brandGreen: Color(0xFF11A670),
    brandGreenSoft: Color(0x1E11A670),
    gold: Color(0xFFC97D10),
    goldSoft: Color(0x22FFB547),
    danger: Color(0xFFD43838),
    dangerSoft: Color(0x1CE65353),
    pitchOuter: Color(0xFF166544),
    pitchInner: Color(0xFF1F8259),
  );

  @override
  AppColors copyWith({
    Color? background,
    Color? surface,
    Color? surfaceAlt,
    Color? border,
    Color? textPrimary,
    Color? textMuted,
    Color? brandGreen,
    Color? brandGreenSoft,
    Color? gold,
    Color? goldSoft,
    Color? danger,
    Color? dangerSoft,
    Color? pitchOuter,
    Color? pitchInner,
  }) {
    return AppColors(
      background: background ?? this.background,
      surface: surface ?? this.surface,
      surfaceAlt: surfaceAlt ?? this.surfaceAlt,
      border: border ?? this.border,
      textPrimary: textPrimary ?? this.textPrimary,
      textMuted: textMuted ?? this.textMuted,
      brandGreen: brandGreen ?? this.brandGreen,
      brandGreenSoft: brandGreenSoft ?? this.brandGreenSoft,
      gold: gold ?? this.gold,
      goldSoft: goldSoft ?? this.goldSoft,
      danger: danger ?? this.danger,
      dangerSoft: dangerSoft ?? this.dangerSoft,
      pitchOuter: pitchOuter ?? this.pitchOuter,
      pitchInner: pitchInner ?? this.pitchInner,
    );
  }

  @override
  AppColors lerp(ThemeExtension<AppColors>? other, double t) {
    if (other is! AppColors) return this;
    return AppColors(
      background: Color.lerp(background, other.background, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceAlt: Color.lerp(surfaceAlt, other.surfaceAlt, t)!,
      border: Color.lerp(border, other.border, t)!,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      brandGreen: Color.lerp(brandGreen, other.brandGreen, t)!,
      brandGreenSoft: Color.lerp(brandGreenSoft, other.brandGreenSoft, t)!,
      gold: Color.lerp(gold, other.gold, t)!,
      goldSoft: Color.lerp(goldSoft, other.goldSoft, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerSoft: Color.lerp(dangerSoft, other.dangerSoft, t)!,
      pitchOuter: Color.lerp(pitchOuter, other.pitchOuter, t)!,
      pitchInner: Color.lerp(pitchInner, other.pitchInner, t)!,
    );
  }
}

extension AppColorsX on BuildContext {
  AppColors get colors => Theme.of(this).extension<AppColors>() ?? AppColors.dark;
}

class AppTheme {
  static const tabularStyle = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

  static ThemeData build(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final palette = isDark ? AppColors.dark : AppColors.light;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: palette.background,
      extensions: [palette],
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: palette.brandGreen,
        onPrimary: const Color(0xFF0A1419),
        secondary: palette.gold,
        onSecondary: const Color(0xFF0A1419),
        error: palette.danger,
        onError: Colors.white,
        surface: palette.surface,
        onSurface: palette.textPrimary,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: palette.surface,
        foregroundColor: palette.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        surfaceTintColor: Colors.transparent,
        shape: Border(bottom: BorderSide(color: palette.border)),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: palette.surface,
        indicatorColor: palette.brandGreenSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final active = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
            color: active ? palette.brandGreen : palette.textMuted,
          );
        }),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: palette.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: palette.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: palette.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: palette.brandGreen, width: 1.6),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          backgroundColor: palette.brandGreen,
          foregroundColor: const Color(0xFF091318),
          disabledBackgroundColor: palette.surfaceAlt,
          disabledForegroundColor: palette.textMuted,
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, letterSpacing: 0.1),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: palette.surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        dragHandleColor: palette.textMuted.withValues(alpha: 0.35),
        dragHandleSize: const Size(38, 4),
        modalBarrierColor: Colors.black.withValues(alpha: 0.52),
        clipBehavior: Clip.antiAlias,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
    );
  }
}
