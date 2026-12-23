import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/app_bottom_sheet.dart';
import '../../../core/widgets/state_views.dart';
import '../../shared/domain/models.dart';
import '../../teams/data/team_builder_provider.dart';
import '../data/contests_provider.dart';

class ContestsScreen extends ConsumerStatefulWidget {
  const ContestsScreen({super.key, this.contestId});

  final String? contestId;

  @override
  ConsumerState<ContestsScreen> createState() => _ContestsScreenState();
}

class _ContestsScreenState extends ConsumerState<ContestsScreen> {
  String _categoryFilter = 'ALL';

  Future<void> _showJoinSheet(VirtualContest contest) async {
    final teams = await ref.read(myTeamsProvider.future);
    final eligible = teams.where((t) => t.matchId == contest.matchId).toList();
    if (!mounted) return;

    if (eligible.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Create a fantasy XI for this match first.')),
      );
      ref.read(draftTeamProvider.notifier).initMatch(contest.matchId);
      context.push('/matches/${contest.matchId}/create-team');
      return;
    }

    String chosenTeamId = eligible.first.id;
    await showAppBottomSheet<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) => AppBottomSheet(
            title: 'Join ${contest.name}',
            subtitle: 'Virtual points only — entries and rankings have no cash value.',
            footer: FilledButton(
              onPressed: () async {
                Navigator.of(ctx).pop();
                try {
                  await joinContestAction(ref, contestId: contest.id, teamId: chosenTeamId);
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Entered virtual contest.')));
                    context.push('/contests/${contest.id}/leaderboard');
                  }
                } catch (e) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
                  }
                }
              },
              child: Text('Confirm Entry (${contest.entryPoints == 0 ? 'Free' : '${contest.entryPoints} VP'})'),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: eligible.map((team) {
                final isChosen = team.id == chosenTeamId;
                return ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  leading: Icon(
                    isChosen ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                    color: isChosen ? Theme.of(ctx).colorScheme.primary : null,
                  ),
                  title: Text(team.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  onTap: () => setModalState(() => chosenTeamId = team.id),
                );
              }).toList(),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;

    if (widget.contestId != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Contest Detail', style: TextStyle(fontWeight: FontWeight.w800))),
        body: ref.watch(contestDetailProvider(widget.contestId!)).when(
              loading: () => const MatchListSkeleton(),
              error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(contestDetailProvider(widget.contestId!))),
              data: (contest) => Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _ContestCard(contest: contest, onJoin: () => _showJoinSheet(contest), onLeaderboard: () => context.push('/contests/${contest.id}/leaderboard')),
                  ],
                ),
              ),
            ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Virtual Contests', style: TextStyle(fontWeight: FontWeight.w800))),
      body: ref.watch(allContestsProvider).when(
            loading: () => const MatchListSkeleton(),
            error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(allContestsProvider)),
            data: (contests) {
              final filtered = contests.where((item) => _categoryFilter == 'ALL' || item.category == _categoryFilter).toList();
              return Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 840),
                  child: Column(
                    children: [
                      Container(
                        margin: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        decoration: BoxDecoration(
                          color: c.surface,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: c.border),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.verified_user_outlined, color: c.brandGreen, size: 18),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text('Virtual points only — zero real-money entry or cash prizes.', style: TextStyle(fontSize: 12, color: c.textMuted)),
                            ),
                          ],
                        ),
                      ),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                        child: Row(
                          children: ['ALL', 'FREE', 'MEGA', 'H2H'].map((cat) {
                            return Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: ChoiceChip(
                                label: Text(cat == 'ALL' ? 'All Contests' : cat),
                                selected: _categoryFilter == cat,
                                onSelected: (_) => setState(() => _categoryFilter = cat),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                      Expanded(
                        child: filtered.isEmpty
                            ? const EmptyStateView(
                                icon: Icons.emoji_events_outlined,
                                title: 'No open contests',
                                subtitle: 'Virtual contests for upcoming matches will appear here once scheduled.',
                              )
                            : RefreshIndicator(
                                onRefresh: () async => ref.invalidate(allContestsProvider),
                                child: ListView.separated(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: filtered.length,
                                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                                  itemBuilder: (_, i) => _ContestCard(
                                    contest: filtered[i],
                                    onJoin: () => _showJoinSheet(filtered[i]),
                                    onLeaderboard: () => context.push('/contests/${filtered[i].id}/leaderboard'),
                                  ),
                                ),
                              ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
    );
  }
}

class _ContestCard extends StatelessWidget {
  const _ContestCard({required this.contest, required this.onJoin, required this.onLeaderboard});

  final VirtualContest contest;
  final VoidCallback onJoin;
  final VoidCallback onLeaderboard;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final fillRatio = (contest.joinedCount / contest.maxParticipants).clamp(0.0, 1.0);
    final isOpen = contest.status == 'OPEN';
    final spotsLeft = contest.maxParticipants - contest.joinedCount;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (contest.matchLabel != null) ...[
            Text('${contest.matchLabel} · ${contest.category}', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.5, color: c.textMuted)),
            const SizedBox(height: 6),
          ],
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(contest.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 4),
                    Text(contest.prizeLabel, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.gold)),
                  ],
                ),
              ),
              FilledButton(
                style: FilledButton.styleFrom(minimumSize: const Size(86, 40)),
                onPressed: isOpen && spotsLeft > 0 ? onJoin : null,
                child: Text(contest.entryPoints == 0 ? 'Free' : '${contest.entryPoints} VP'),
              ),
            ],
          ),
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(value: fillRatio, minHeight: 6, backgroundColor: c.background, color: c.brandGreen),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '$spotsLeft spots left (${contest.joinedCount}/${contest.maxParticipants})',
                style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted),
              ),
              TextButton(
                onPressed: onLeaderboard,
                child: Text(
                  contest.joinedTeamIds.isNotEmpty ? 'Joined · Leaderboard →' : 'Leaderboard →',
                  style: TextStyle(color: c.brandGreen, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
