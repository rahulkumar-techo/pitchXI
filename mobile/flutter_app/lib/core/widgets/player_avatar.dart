import 'package:flutter/material.dart';
import 'team_badge.dart';

class PlayerAvatar extends StatelessWidget {
  const PlayerAvatar({
    super.key,
    required this.name,
    required this.teamCode,
    this.imageUrl,
    this.size = 40,
  });

  final String name;
  final String teamCode;
  final String? imageUrl;
  final double size;

  String get _initials {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final teamColor = TeamBadge.colorForCode(teamCode);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: teamColor.withValues(alpha: 0.16),
        border: Border.all(color: teamColor.withValues(alpha: 0.65), width: 1.4),
      ),
      clipBehavior: Clip.antiAlias,
      child: imageUrl != null && imageUrl!.trim().isNotEmpty
          ? Image.network(
              imageUrl!,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => _InitialsFallback(initials: _initials, color: teamColor, size: size),
            )
          : _InitialsFallback(initials: _initials, color: teamColor, size: size),
    );
  }
}

class _InitialsFallback extends StatelessWidget {
  const _InitialsFallback({required this.initials, required this.color, required this.size});
  final String initials;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      alignment: Alignment.center,
      color: color,
      child: Text(
        initials,
        style: TextStyle(color: Colors.white, fontSize: size * 0.34, fontWeight: FontWeight.w800),
      ),
    );
  }
}
