import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/player_avatar.dart';
import '../../../core/widgets/state_views.dart';
import '../../auth/data/auth_provider.dart';
import '../../contests/data/contests_provider.dart';
import '../../shared/domain/models.dart';

class LeaderboardScreen extends ConsumerWidget {
  const LeaderboardScreen({super.key, required this.contestId});

  final String contestId;

  void _openBreakdownSheet(BuildContext context, LeaderboardEntry row) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 560),
      builder: (_) => _EntryBreakdownSheet(contestId: contestId, entry: row),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final currentUserId = ref.watch(authProvider).user?.id;
    final boardAsync = ref.watch(contestLeaderboardProvider(contestId));

    return Scaffold(
      appBar: AppBar(
        title: const Text('Contest Leaderboard', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            tooltip: 'Refresh rankings',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(contestLeaderboardProvider(contestId)),
          ),
        ],
      ),
      body: boardAsync.when(
        loading: () => const MatchListSkeleton(),
        error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(contestLeaderboardProvider(contestId))),
        data: (result) {
          if (result.entries.isEmpty) {
            return const EmptyStateView(
              icon: Icons.leaderboard_outlined,
              title: 'No participants yet',
              subtitle: 'Join this virtual contest with a saved team to appear in the rankings.',
            );
          }

          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 840),
              child: Column(
                children: [
                  Container(
                    width: double.infinity,
                    margin: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(12), border: Border.all(color: c.border)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (result.contestName != null)
                          Text(result.contestName!, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                        const SizedBox(height: 2),
                        Text('Order: ${result.tieBreaker} · Tap any row for player ledger', style: TextStyle(fontSize: 12, color: c.textMuted)),
                      ],
                    ),
                  ),
                  Expanded(
                    child: RefreshIndicator(
                      onRefresh: () async => ref.invalidate(contestLeaderboardProvider(contestId)),
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: result.entries.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 8),
                        itemBuilder: (_, index) {
                          final row = result.entries[index];
                          final isSelf = row.userId == currentUserId;
                          final rankBg = switch (row.rank) {
                            1 => c.gold,
                            2 => const Color(0xFFCBD5E1),
                            3 => const Color(0xFFD97706),
                            _ => c.background,
                          };
                          final rankFg = row.rank <= 3 ? const Color(0xFF091318) : c.textPrimary;

                          return Material(
                            color: isSelf ? c.brandGreenSoft : c.surface,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                              side: BorderSide(color: isSelf ? c.brandGreen : c.border),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: () => _openBreakdownSheet(context, row),
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 36,
                                      height: 36,
                                      alignment: Alignment.center,
                                      decoration: BoxDecoration(color: rankBg, borderRadius: BorderRadius.circular(10)),
                                      child: Text('#${row.rank}', style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w900, color: rankFg)),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text('${row.userName}${isSelf ? ' (You)' : ''}', style: const TextStyle(fontWeight: FontWeight.w800)),
                                          Text(row.teamName, style: TextStyle(fontSize: 12, color: c.textMuted)),
                                        ],
                                      ),
                                    ),
                                    Text(
                                      '${row.points.toStringAsFixed(1)} pts',
                                      style: AppTheme.tabularStyle.copyWith(fontSize: 15, fontWeight: FontWeight.w900, color: c.brandGreen),
                                    ),
                                    const SizedBox(width: 4),
                                    Icon(Icons.chevron_right_rounded, size: 18, color: c.textMuted),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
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

class _EntryBreakdownSheet extends ConsumerWidget {
  const _EntryBreakdownSheet({required this.contestId, required this.entry});

  final String contestId;
  final LeaderboardEntry entry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final breakdownAsync = ref.watch(entryBreakdownProvider((contestId: contestId, entryId: entry.id)));

    return DraggableScrollableSheet(
      initialChildSize: 0.72,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (_, scrollCtrl) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 16),
        child: breakdownAsync.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ErrorRetryView(
            message: e.toString(),
            onRetry: () => ref.invalidate(entryBreakdownProvider((contestId: contestId, entryId: entry.id))),
          ),
          data: (data) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(data.teamName, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                        Text('${data.userName} · Rules ${data.ruleVersion}', style: TextStyle(fontSize: 12, color: c.textMuted)),
                      ],
                    ),
                  ),
                  Text('${data.totalPoints.toStringAsFixed(1)} pts', style: AppTheme.tabularStyle.copyWith(fontSize: 18, fontWeight: FontWeight.w900, color: c.brandGreen)),
                ],
              ),
              const SizedBox(height: 12),
              Divider(height: 1, color: c.border),
              Expanded(
                child: ListView.separated(
                  controller: scrollCtrl,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  itemCount: data.players.length,
                  separatorBuilder: (_, _) => Divider(height: 1, color: c.border),
                  itemBuilder: (_, idx) {
                    final p = data.players[idx];
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: PlayerAvatar(name: p.name, teamCode: p.realTeamCode, imageUrl: p.imageUrl, size: 36),
                      title: Row(
                        children: [
                          Flexible(child: Text(p.name, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14))),
                          if (p.isCaptain) ...[
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: c.goldSoft, borderRadius: BorderRadius.circular(6)),
                              child: Text('C 2×', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: c.gold)),
                            ),
                          ],
                          if (p.isViceCaptain) ...[
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: c.brandGreenSoft, borderRadius: BorderRadius.circular(6)),
                              child: Text('VC 1.5×', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: c.brandGreen)),
                            ),
                          ],
                        ],
                      ),
                      subtitle: Row(
                        children: [
                          CountryFlagChip(codeOrIso: p.countryCode ?? p.realTeamCode, compact: true),
                          const SizedBox(width: 6),
                          Text('${p.role} · ${p.basePoints.toStringAsFixed(0)} × ${p.multiplier}×', style: TextStyle(fontSize: 12, color: c.textMuted)),
                        ],
                      ),
                      trailing: Text(
                        p.adjustedPoints.toStringAsFixed(1),
                        style: AppTheme.tabularStyle.copyWith(fontSize: 15, fontWeight: FontWeight.w800, color: c.brandGreen),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
