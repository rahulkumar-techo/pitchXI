import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/player_avatar.dart';
import '../../../core/widgets/state_views.dart';
import '../../../core/widgets/team_badge.dart';
import '../../contests/data/contests_provider.dart';
import '../../shared/domain/models.dart';
import '../../teams/data/team_builder_provider.dart';
import '../data/matches_provider.dart';

class MatchDetailScreen extends ConsumerWidget {
  const MatchDetailScreen({super.key, required this.matchId});

  final String matchId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final matchAsync = ref.watch(matchDetailProvider(matchId));

    return matchAsync.when(
      loading: () => const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (err, _) => Scaffold(
        appBar: AppBar(),
        body: ErrorRetryView(message: err.toString(), onRetry: () => ref.invalidate(matchDetailProvider(matchId))),
      ),
      data: (match) {
        final isUpcoming = match.status == MatchStatus.upcoming;
        return DefaultTabController(
          length: 3,
          child: Scaffold(
            appBar: AppBar(
              title: Text('${match.teamACode} vs ${match.teamBCode}', style: const TextStyle(fontWeight: FontWeight.w800)),
              bottom: PreferredSize(
                preferredSize: const Size.fromHeight(132),
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          color: c.background,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: c.border),
                        ),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    TeamBadge(code: match.teamACode, countryCode: match.teamACountryCode, size: 34),
                                    const SizedBox(width: 8),
                                    Text(match.teamAName, style: const TextStyle(fontWeight: FontWeight.w700)),
                                  ],
                                ),
                                Text(
                                  DateFormat('MMM d · jm').format(match.startsAt.toLocal()),
                                  style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.brandGreen, fontWeight: FontWeight.w700),
                                ),
                                Row(
                                  children: [
                                    Text(match.teamBName, style: const TextStyle(fontWeight: FontWeight.w700)),
                                    const SizedBox(width: 8),
                                    TeamBadge(code: match.teamBCode, countryCode: match.teamBCountryCode, size: 34),
                                  ],
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(match.venue, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11, color: c.textMuted)),
                          ],
                        ),
                      ),
                    ),
                    TabBar(
                      indicatorColor: c.brandGreen,
                      labelColor: c.brandGreen,
                      unselectedLabelColor: c.textMuted,
                      tabs: const [
                        Tab(text: 'Squad'),
                        Tab(text: 'My Teams'),
                        Tab(text: 'Contests'),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            body: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 840),
                child: TabBarView(
                  children: [
                    _SquadTab(matchId: matchId),
                    _MyTeamsTab(matchId: matchId, isUpcoming: isUpcoming),
                    _ContestsTab(matchId: matchId),
                  ],
                ),
              ),
            ),
            bottomNavigationBar: SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: FilledButton(
                  onPressed: isUpcoming
                      ? () {
                          ref.read(draftTeamProvider.notifier).initMatch(matchId);
                          context.push('/matches/$matchId/create-team');
                        }
                      : null,
                  child: Text(isUpcoming ? 'Create Fantasy XI' : 'Match Locked (${match.status.name.toUpperCase()})'),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SquadTab extends ConsumerStatefulWidget {
  const _SquadTab({required this.matchId});
  final String matchId;

  @override
  ConsumerState<_SquadTab> createState() => _SquadTabState();
}

class _SquadTabState extends ConsumerState<_SquadTab> {
  String _search = '';

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ref.watch(matchPlayersProvider(widget.matchId)).when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(matchPlayersProvider(widget.matchId))),
          data: (players) {
            if (players.isEmpty) {
              return const EmptyStateView(
                icon: Icons.person_search_outlined,
                title: 'Squad not published yet',
                subtitle: 'Players for this fixture will appear once added by an administrator.',
              );
            }
            final filtered = players.where((p) {
              if (_search.isEmpty) return true;
              final q = _search.toLowerCase();
              return p.name.toLowerCase().contains(q) || p.realTeamCode.toLowerCase().contains(q) || p.roleLabel.toLowerCase().contains(q);
            }).toList();

            return Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                  child: TextField(
                    onChanged: (v) => setState(() => _search = v),
                    decoration: const InputDecoration(
                      hintText: 'Search player, role or team...',
                      prefixIcon: Icon(Icons.search_rounded, size: 20),
                    ),
                  ),
                ),
                Expanded(
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: filtered.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, i) {
                      final p = filtered[i];
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                        child: Row(
                          children: [
                            PlayerAvatar(name: p.name, teamCode: p.realTeamCode, imageUrl: p.imageUrl, size: 40),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                                  const SizedBox(height: 4),
                                  Wrap(
                                    spacing: 6,
                                    runSpacing: 4,
                                    crossAxisAlignment: WrapCrossAlignment.center,
                                    children: [
                                      CountryFlagChip(codeOrIso: p.countryCode ?? p.realTeamCode, compact: true),
                                      Text('${p.roleLabel} · ${p.isAvailable ? 'Playing' : 'Out'}', style: TextStyle(fontSize: 12, color: p.isAvailable ? c.textMuted : c.danger)),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            Text('${p.credits.toStringAsFixed(1)} Cr', style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w800, color: c.gold)),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ],
            );
          },
        );
  }
}

class _MyTeamsTab extends ConsumerWidget {
  const _MyTeamsTab({required this.matchId, required this.isUpcoming});
  final String matchId;
  final bool isUpcoming;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    return ref.watch(myTeamsProvider).when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(myTeamsProvider)),
          data: (teams) {
            final filtered = teams.where((t) => t.matchId == matchId).toList();
            if (filtered.isEmpty) {
              return const EmptyStateView(
                icon: Icons.group_add_outlined,
                title: 'No fantasy teams yet',
                subtitle: 'Tap Create Fantasy XI below to select 11 players for this match.',
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: filtered.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (_, i) {
                final t = filtered[i];
                final cap = t.players.where((p) => p.id == t.captainPlayerId).firstOrNull;
                final vc = t.players.where((p) => p.id == t.viceCaptainPlayerId).firstOrNull;
                return Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(t.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                          if (isUpcoming)
                            TextButton(
                              onPressed: () {
                                ref.read(draftTeamProvider.notifier).initFromExistingTeam(t);
                                context.push('/matches/$matchId/create-team');
                              },
                              child: const Text('Edit'),
                            ),
                          OutlinedButton(
                            onPressed: () => context.push('/teams/${t.id}'),
                            child: const Text('Preview'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                              decoration: BoxDecoration(color: c.goldSoft, borderRadius: BorderRadius.circular(10)),
                              child: Text('C (2×): ${cap?.name ?? '-'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.gold)),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                              decoration: BoxDecoration(color: c.brandGreenSoft, borderRadius: BorderRadius.circular(10)),
                              child: Text('VC (1.5×): ${vc?.name ?? '-'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.brandGreen)),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            );
          },
        );
  }
}

class _ContestsTab extends ConsumerWidget {
  const _ContestsTab({required this.matchId});
  final String matchId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    return ref.watch(matchContestsProvider(matchId)).when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(matchContestsProvider(matchId))),
          data: (contests) {
            if (contests.isEmpty) {
              return const EmptyStateView(
                icon: Icons.emoji_events_outlined,
                title: 'No contests available',
                subtitle: 'Virtual contests for this match will appear here once opened.',
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: contests.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (_, i) {
                final contest = contests[i];
                final fillRatio = (contest.joinedCount / contest.maxParticipants).clamp(0.0, 1.0);
                return Material(
                  color: c.surface,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: c.border)),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => context.push('/contests/${contest.id}'),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(child: Text(contest.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800))),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                decoration: BoxDecoration(color: c.brandGreen, borderRadius: BorderRadius.circular(8)),
                                child: Text(
                                  contest.entryPoints == 0 ? 'FREE' : '${contest.entryPoints} VP',
                                  style: AppTheme.tabularStyle.copyWith(color: const Color(0xFF091318), fontWeight: FontWeight.w800, fontSize: 12),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(contest.prizeLabel, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.gold)),
                          const SizedBox(height: 12),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(999),
                            child: LinearProgressIndicator(value: fillRatio, minHeight: 6, backgroundColor: c.background, color: c.brandGreen),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text('${contest.joinedCount} / ${contest.maxParticipants} spots filled', style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted)),
                              Text('Leaderboard →', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.brandGreen)),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        );
  }
}
