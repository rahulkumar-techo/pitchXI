import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/player_avatar.dart';
import '../../../core/widgets/state_views.dart';
import '../../matches/data/matches_provider.dart';
import '../../shared/domain/models.dart';
import '../data/team_builder_provider.dart';
import 'captain_selection_screen.dart';
import 'team_preview_screen.dart';

class PlayerSelectionScreen extends ConsumerStatefulWidget {
  const PlayerSelectionScreen({super.key, required this.matchId});

  final String matchId;

  @override
  ConsumerState<PlayerSelectionScreen> createState() => _PlayerSelectionScreenState();
}

class _PlayerSelectionScreenState extends ConsumerState<PlayerSelectionScreen> {
  PlayerRole _activeRole = PlayerRole.wk;
  String _teamFilter = 'ALL';
  bool _sortCreditsDesc = true;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(draftTeamProvider.notifier).initMatch(widget.matchId));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final draft = ref.watch(draftTeamProvider);
    final playersAsync = ref.watch(matchPlayersProvider(widget.matchId));
    final teamSplits = draft.realTeamCounts.entries.map((e) => '${e.key} ${e.value}').join(' · ');

    return Scaffold(
      appBar: AppBar(
        title: Text(draft.editingTeamId != null ? 'Edit Fantasy XI' : 'Build Your XI', style: const TextStyle(fontWeight: FontWeight.w800)),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(118),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: c.background,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: c.border),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Players', style: TextStyle(fontSize: 11, color: c.textMuted)),
                          AnimatedSwitcher(
                            duration: const Duration(milliseconds: 160),
                            child: Text(
                              '${draft.selectedPlayers.length} / 11',
                              key: ValueKey(draft.selectedPlayers.length),
                              style: AppTheme.tabularStyle.copyWith(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: draft.selectedPlayers.length == 11 ? c.brandGreen : c.textPrimary,
                              ),
                            ),
                          ),
                        ],
                      ),
                      Text(
                        teamSplits.isEmpty ? 'Max 7 per team' : teamSplits,
                        style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w700, color: c.textMuted),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text('Credits Left', style: TextStyle(fontSize: 11, color: c.textMuted)),
                          Text(
                            draft.creditsRemaining.toStringAsFixed(1),
                            style: AppTheme.tabularStyle.copyWith(fontSize: 16, fontWeight: FontWeight.w800, color: c.gold),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: List.generate(11, (index) {
                    final filled = index < draft.selectedPlayers.length;
                    return Expanded(
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 160),
                        height: 5,
                        margin: const EdgeInsets.symmetric(horizontal: 2),
                        decoration: BoxDecoration(
                          color: filled ? c.brandGreen : c.surfaceAlt,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    );
                  }),
                ),
                const SizedBox(height: 10),
                Row(
                  children: PlayerRole.values.map((role) {
                    final count = draft.countRole(role);
                    final lim = DraftTeamState.roleLimits[role]!;
                    final selected = _activeRole == role;
                    final validRole = count >= lim.min && count <= lim.max;
                    final roleLabel = role.name.toUpperCase();
                    return Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _activeRole = role),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          decoration: BoxDecoration(
                            border: Border(bottom: BorderSide(color: selected ? c.brandGreen : Colors.transparent, width: 2.5)),
                          ),
                          child: Column(
                            children: [
                              Text(
                                '$roleLabel ($count)',
                                style: AppTheme.tabularStyle.copyWith(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: selected ? c.brandGreen : c.textPrimary,
                                ),
                              ),
                              Text(
                                '${lim.min}-${lim.max}',
                                style: AppTheme.tabularStyle.copyWith(
                                  fontSize: 10,
                                  color: validRole ? c.brandGreen : c.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
        ),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            children: [
              if (draft.validationError != null)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: c.dangerSoft,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: c.danger.withValues(alpha: 0.5)),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.info_outline_rounded, size: 16, color: c.danger),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(draft.validationError!, style: TextStyle(color: c.danger, fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ),
              Expanded(
                child: playersAsync.when(
                  loading: () => const MatchListSkeleton(),
                  error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(matchPlayersProvider(widget.matchId))),
                  data: (players) {
                    final teamCodes = players.map((p) => p.realTeamCode).toSet().toList()..sort();
                    final filtered = players.where((p) {
                      final roleMatch = p.role == _activeRole;
                      final teamMatch = _teamFilter == 'ALL' || p.realTeamCode == _teamFilter;
                      return roleMatch && teamMatch;
                    }).toList()
                      ..sort((a, b) => _sortCreditsDesc ? b.credits.compareTo(a.credits) : a.credits.compareTo(b.credits));

                    return Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
                          child: Row(
                            children: [
                              Expanded(
                                child: SingleChildScrollView(
                                  scrollDirection: Axis.horizontal,
                                  child: Row(
                                    children: ['ALL', ...teamCodes].map((code) {
                                      final active = _teamFilter == code;
                                      return Padding(
                                        padding: const EdgeInsets.only(right: 6),
                                        child: ChoiceChip(
                                          label: Text(code == 'ALL' ? 'All Teams' : code),
                                          selected: active,
                                          onSelected: (_) => setState(() => _teamFilter = code),
                                        ),
                                      );
                                    }).toList(),
                                  ),
                                ),
                              ),
                              TextButton.icon(
                                onPressed: () => setState(() => _sortCreditsDesc = !_sortCreditsDesc),
                                icon: Icon(_sortCreditsDesc ? Icons.arrow_downward_rounded : Icons.arrow_upward_rounded, size: 16),
                                label: const Text('Credits'),
                              ),
                            ],
                          ),
                        ),
                        Expanded(
                          child: filtered.isEmpty
                              ? const EmptyStateView(
                                  icon: Icons.person_off_outlined,
                                  title: 'No players in this filter',
                                  subtitle: 'Try selecting All Teams or switching role tabs.',
                                )
                              : ListView.separated(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: filtered.length,
                                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                                  itemBuilder: (_, index) {
                                    final player = filtered[index];
                                    final picked = draft.selectedPlayers.any((p) => p.id == player.id);
                                    return Material(
                                      color: picked ? c.brandGreenSoft : c.surface,
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(14),
                                        side: BorderSide(color: picked ? c.brandGreen : c.border),
                                      ),
                                      clipBehavior: Clip.antiAlias,
                                      child: InkWell(
                                        onTap: () => ref.read(draftTeamProvider.notifier).togglePlayer(player),
                                        child: Opacity(
                                          opacity: player.isAvailable ? 1.0 : 0.55,
                                          child: Padding(
                                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                                            child: Row(
                                              children: [
                                                PlayerAvatar(name: player.name, teamCode: player.realTeamCode, imageUrl: player.imageUrl, size: 42),
                                                const SizedBox(width: 12),
                                                Expanded(
                                                  child: Column(
                                                    crossAxisAlignment: CrossAxisAlignment.start,
                                                    children: [
                                                      Text(player.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                                                      const SizedBox(height: 4),
                                                      Wrap(
                                                        spacing: 6,
                                                        runSpacing: 4,
                                                        crossAxisAlignment: WrapCrossAlignment.center,
                                                        children: [
                                                          CountryFlagChip(codeOrIso: player.countryCode ?? player.realTeamCode, compact: true),
                                                          Text(player.roleLabel, style: TextStyle(fontSize: 12, color: c.textMuted)),
                                                        ],
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                                Text(
                                                  '${player.credits.toStringAsFixed(1)} Cr',
                                                  style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w800, color: c.gold),
                                                ),
                                                const SizedBox(width: 12),
                                                Semantics(
                                                  label: picked ? 'Remove ${player.name}' : 'Add ${player.name}',
                                                  child: Container(
                                                    width: 32,
                                                    height: 32,
                                                    decoration: BoxDecoration(
                                                      color: picked ? c.brandGreen : c.surfaceAlt,
                                                      borderRadius: BorderRadius.circular(9),
                                                    ),
                                                    child: Icon(
                                                      picked ? Icons.check_rounded : Icons.add_rounded,
                                                      size: 20,
                                                      color: picked ? const Color(0xFF091318) : c.textPrimary,
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                      ],
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Expanded(
                flex: 2,
                child: OutlinedButton(
                  onPressed: () {
                    final draftTeam = FantasyTeam(
                      id: 'draft',
                      matchId: widget.matchId,
                      name: draft.teamName.isEmpty ? 'Draft XI' : draft.teamName,
                      captainPlayerId: draft.captainId ?? '',
                      viceCaptainPlayerId: draft.viceCaptainId ?? '',
                      players: draft.selectedPlayers,
                    );
                    Navigator.of(context).push(MaterialPageRoute(builder: (_) => TeamPreviewScreen(teamOverride: draftTeam)));
                  },
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                    side: BorderSide(color: c.border),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: const Text('Preview'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                flex: 3,
                child: FilledButton(
                  onPressed: draft.isSquadValid
                      ? () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CaptainSelectionScreen()))
                      : null,
                  child: Text(draft.isSquadValid ? 'Continue to C / VC' : 'Pick ${11 - draft.selectedPlayers.length} more'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
