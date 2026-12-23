import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/state_views.dart';
import '../../shared/domain/models.dart';
import '../data/team_builder_provider.dart';

class MyTeamsScreen extends ConsumerWidget {
  const MyTeamsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final teamsAsync = ref.watch(myTeamsProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('My Teams', style: TextStyle(fontWeight: FontWeight.w800))),
      body: teamsAsync.when(
        loading: () => const MatchListSkeleton(),
        error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(myTeamsProvider)),
        data: (teams) {
          if (teams.isEmpty) {
            return EmptyStateView(
              icon: Icons.groups_outlined,
              title: 'No fantasy teams yet',
              subtitle: 'Open an upcoming fixture on the Matches tab to draft your 11-player XI.',
              actionLabel: 'Browse Matches',
              onAction: () => context.go('/home'),
            );
          }

          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 840),
              child: RefreshIndicator(
                onRefresh: () async => ref.invalidate(myTeamsProvider),
                child: ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: teams.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, index) {
                    final team = teams[index];
                    final cap = team.players.where((p) => p.id == team.captainPlayerId).firstOrNull;
                    final vc = team.players.where((p) => p.id == team.viceCaptainPlayerId).firstOrNull;
                    final wks = team.players.where((p) => p.role == PlayerRole.wk).length;
                    final bats = team.players.where((p) => p.role == PlayerRole.bat).length;
                    final ars = team.players.where((p) => p.role == PlayerRole.ar).length;
                    final bowls = team.players.where((p) => p.role == PlayerRole.bowl).length;

                    return Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(team.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                                    const SizedBox(height: 2),
                                    Text(
                                      '${team.matchCodeLabel ?? 'Match'} · $wks WK · $bats BAT · $ars AR · $bowls BOWL',
                                      style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted),
                                    ),
                                  ],
                                ),
                              ),
                              if (team.isEditable)
                                TextButton(
                                  onPressed: () {
                                    ref.read(draftTeamProvider.notifier).initFromExistingTeam(team);
                                    context.push('/matches/${team.matchId}/create-team');
                                  },
                                  child: const Text('Edit'),
                                ),
                              OutlinedButton(
                                onPressed: () => context.push('/teams/${team.id}'),
                                child: const Text('Pitch View'),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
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
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
