import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/player_avatar.dart';
import '../../../core/widgets/state_views.dart';
import '../../shared/domain/models.dart';
import '../data/team_builder_provider.dart';

class TeamPreviewScreen extends ConsumerStatefulWidget {
  const TeamPreviewScreen({super.key, this.teamId, this.teamOverride});

  final String? teamId;
  final FantasyTeam? teamOverride;

  @override
  ConsumerState<TeamPreviewScreen> createState() => _TeamPreviewScreenState();
}

class _TeamPreviewScreenState extends ConsumerState<TeamPreviewScreen> {
  bool _accessibleListMode = false;

  @override
  Widget build(BuildContext context) {
    if (widget.teamOverride != null) {
      return _buildScaffold(widget.teamOverride!);
    }
    return ref.watch(teamDetailProvider(widget.teamId!)).when(
          loading: () => const Scaffold(body: Center(child: CircularProgressIndicator())),
          error: (e, _) => Scaffold(
            appBar: AppBar(),
            body: ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(teamDetailProvider(widget.teamId!))),
          ),
          data: _buildScaffold,
        );
  }

  Widget _buildScaffold(FantasyTeam team) {
    final c = context.colors;
    final totalCredits = team.players.fold<double>(0, (sum, p) => sum + p.credits);

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(team.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            Text(
              '${team.players.length}/11 Players · ${totalCredits.toStringAsFixed(1)} Cr',
              style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.brandGreen, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        actions: [
          if (widget.teamOverride == null && team.isEditable)
            IconButton(
              tooltip: 'Edit team',
              icon: const Icon(Icons.edit_outlined),
              onPressed: () {
                ref.read(draftTeamProvider.notifier).initFromExistingTeam(team);
                context.push('/matches/${team.matchId}/create-team');
              },
            ),
          TextButton.icon(
            onPressed: () => setState(() => _accessibleListMode = !_accessibleListMode),
            icon: Icon(_accessibleListMode ? Icons.stadium_outlined : Icons.view_list_outlined, size: 18),
            label: Text(_accessibleListMode ? 'Pitch' : 'List'),
          ),
        ],
      ),
      body: _accessibleListMode ? _AccessibleListView(team: team) : _PitchFormationView(team: team),
    );
  }
}

class _PitchFormationView extends StatelessWidget {
  const _PitchFormationView({required this.team});
  final FantasyTeam team;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final groups = {
      'WICKETKEEPERS': team.players.where((p) => p.role == PlayerRole.wk).toList(),
      'BATTERS': team.players.where((p) => p.role == PlayerRole.bat).toList(),
      'ALL-ROUNDERS': team.players.where((p) => p.role == PlayerRole.ar).toList(),
      'BOWLERS': team.players.where((p) => p.role == PlayerRole.bowl).toList(),
    };

    return CustomPaint(
      painter: _CricketGroundPainter(outer: c.pitchOuter, inner: c.pitchInner),
      child: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: groups.entries.map((entry) {
                return Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                      decoration: BoxDecoration(color: Colors.black26, borderRadius: BorderRadius.circular(999)),
                      child: Text(
                        entry.key,
                        style: const TextStyle(color: Colors.white70, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1.0),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      alignment: WrapAlignment.center,
                      spacing: 12,
                      runSpacing: 8,
                      children: entry.value.map((p) {
                        final isC = p.id == team.captainPlayerId;
                        final isVC = p.id == team.viceCaptainPlayerId;
                        return SizedBox(
                          width: 74,
                          child: Column(
                            children: [
                              Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  PlayerAvatar(name: p.name, teamCode: p.realTeamCode, imageUrl: p.imageUrl, size: 42),
                                  if (isC || isVC)
                                    Positioned(
                                      top: -6,
                                      right: -8,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: isC ? c.gold : c.brandGreen,
                                          borderRadius: BorderRadius.circular(999),
                                          border: Border.all(color: const Color(0xFF091318), width: 1.2),
                                        ),
                                        child: Text(
                                          isC ? 'C' : 'VC',
                                          style: const TextStyle(color: Color(0xFF091318), fontSize: 10, fontWeight: FontWeight.w900),
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(color: const Color(0xEB0B111A), borderRadius: BorderRadius.circular(6)),
                                child: Text(
                                  p.name.split('. ').last,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700),
                                ),
                              ),
                              Text('${p.credits.toStringAsFixed(1)} Cr', style: AppTheme.tabularStyle.copyWith(color: c.gold, fontSize: 10, fontWeight: FontWeight.w700)),
                            ],
                          ),
                        );
                      }).toList(),
                    ),
                  ],
                );
              }).toList(),
            ),
          ),
        ),
      ),
    );
  }
}

class _CricketGroundPainter extends CustomPainter {
  _CricketGroundPainter({required this.outer, required this.inner});
  final Color outer;
  final Color inner;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()..shader = RadialGradient(colors: [inner, outer], radius: 0.9).createShader(rect),
    );

    // Subtle mowed turf bands
    final stripePaint = Paint()..color = Colors.white.withValues(alpha: 0.03);
    const stripeCount = 8;
    final bandHeight = size.height / stripeCount;
    for (var i = 0; i < stripeCount; i += 2) {
      canvas.drawRect(Rect.fromLTWH(0, i * bandHeight, size.width, bandHeight), stripePaint);
    }

    // Outer boundary & 30-yard inner fielding circle
    final ringPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.16)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawOval(rect.deflate(20), ringPaint);
    canvas.drawOval(rect.deflate(size.width * 0.18), ringPaint..color = Colors.white.withValues(alpha: 0.1));

    // 22-yard center pitch strip with batting creases
    final pitchRect = Rect.fromCenter(center: rect.center, width: 64, height: size.height * 0.28);
    canvas.drawRRect(
      RRect.fromRectAndRadius(pitchRect, const Radius.circular(6)),
      Paint()..color = const Color(0xFFD7B788).withValues(alpha: 0.28),
    );
    final creasePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.35)
      ..strokeWidth = 1.2;
    canvas.drawLine(Offset(pitchRect.left + 8, pitchRect.top + 16), Offset(pitchRect.right - 8, pitchRect.top + 16), creasePaint);
    canvas.drawLine(Offset(pitchRect.left + 8, pitchRect.bottom - 16), Offset(pitchRect.right - 8, pitchRect.bottom - 16), creasePaint);
  }

  @override
  bool shouldRepaint(covariant _CricketGroundPainter old) => false;
}

class _AccessibleListView extends StatelessWidget {
  const _AccessibleListView({required this.team});
  final FantasyTeam team;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 720),
        child: ListView.separated(
          padding: const EdgeInsets.all(16),
          itemCount: team.players.length,
          separatorBuilder: (_, _) => const SizedBox(height: 8),
          itemBuilder: (_, index) {
            final p = team.players[index];
            final isC = p.id == team.captainPlayerId;
            final isVC = p.id == team.viceCaptainPlayerId;
            return Semantics(
              label: '${p.name}, ${p.roleLabel}, ${p.realTeamCode}${isC ? ', Captain 2x' : isVC ? ', Vice Captain 1.5x' : ''}',
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                child: Row(
                  children: [
                    PlayerAvatar(name: p.name, teamCode: p.realTeamCode, imageUrl: p.imageUrl, size: 38),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                          const SizedBox(height: 2),
                          Row(
                            children: [
                              CountryFlagChip(codeOrIso: p.countryCode ?? p.realTeamCode, compact: true),
                              const SizedBox(width: 6),
                              Text(p.roleLabel, style: TextStyle(fontSize: 12, color: c.textMuted)),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (isC)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(color: c.goldSoft, borderRadius: BorderRadius.circular(8)),
                        child: Text('Captain 2×', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: c.gold)),
                      ),
                    if (isVC)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(color: c.brandGreenSoft, borderRadius: BorderRadius.circular(8)),
                        child: Text('VC 1.5×', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: c.brandGreen)),
                      ),
                    const SizedBox(width: 10),
                    Text('${p.credits.toStringAsFixed(1)} Cr', style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w700, color: c.gold)),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
