import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/app_bottom_sheet.dart';
import '../../../core/widgets/state_views.dart';
import '../../contests/data/contests_provider.dart';
import '../../matches/data/matches_provider.dart';
import '../../shared/domain/models.dart';
import '../../teams/data/team_builder_provider.dart';
import '../data/groups_provider.dart';

class GroupDetailScreen extends ConsumerWidget {
  const GroupDetailScreen({super.key, required this.groupId});

  final String groupId;

  Future<void> _showCreateContestSheet(BuildContext context, WidgetRef ref) async {
    final matches = await ref.read(matchesProvider(MatchStatus.upcoming).future);
    if (!context.mounted) return;
    if (matches.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No upcoming matches available for a private contest.')),
      );
      return;
    }

    final result = await showAppBottomSheet<({String matchId, String name, int entryPoints, int maxParticipants, String prizeLabel})>(
      context: context,
      builder: (_) => _CreateGroupContestSheet(matches: matches),
    );
    if (result == null) return;
    try {
      await createGroupContestAction(
        ref,
        groupId: groupId,
        matchId: result.matchId,
        name: result.name,
        category: 'MEGA',
        entryPoints: result.entryPoints,
        maxParticipants: result.maxParticipants,
        prizeLabel: result.prizeLabel,
      );
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _joinGroupContest(BuildContext context, WidgetRef ref, VirtualContest contest) async {
    final teams = await ref.read(myTeamsProvider.future);
    final eligible = teams.where((t) => t.matchId == contest.matchId).toList();
    if (!context.mounted) return;

    if (eligible.isEmpty) {
      ref.read(draftTeamProvider.notifier).initMatch(contest.matchId);
      context.push('/matches/${contest.matchId}/create-team');
      return;
    }

    String chosenId = eligible.first.id;
    await showAppBottomSheet<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AppBottomSheet(
          title: 'Enter ${contest.name}',
          subtitle: 'Select one of your saved squads for this fixture',
          footer: FilledButton(
            onPressed: () async {
              Navigator.of(ctx).pop();
              try {
                await joinContestAction(ref, contestId: contest.id, teamId: chosenId);
                ref.invalidate(groupDetailProvider(groupId));
                if (context.mounted) {
                  context.push('/contests/${contest.id}/leaderboard');
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
                }
              }
            },
            child: Text('Join (${contest.entryPoints == 0 ? 'Free' : '${contest.entryPoints} VP'})'),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: eligible.map((t) {
              final isChosen = t.id == chosenId;
              return ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                leading: Icon(
                  isChosen ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                  color: isChosen ? Theme.of(ctx).colorScheme.primary : null,
                ),
                title: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                onTap: () => setModalState(() => chosenId = t.id),
              );
            }).toList(),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final detailAsync = ref.watch(groupDetailProvider(groupId));

    return detailAsync.when(
      loading: () => const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (e, _) => Scaffold(
        appBar: AppBar(),
        body: ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(groupDetailProvider(groupId))),
      ),
      data: (group) => DefaultTabController(
        length: 2,
        child: Scaffold(
          appBar: AppBar(
            title: Text(group.name, style: const TextStyle(fontWeight: FontWeight.w800)),
            actions: [
              TextButton.icon(
                onPressed: () async {
                  await Clipboard.setData(ClipboardData(text: group.inviteCode));
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Invite code ${group.inviteCode} copied')));
                  }
                },
                icon: const Icon(Icons.copy_rounded, size: 16),
                label: Text(group.inviteCode),
              ),
            ],
            bottom: const TabBar(
              tabs: [
                Tab(text: 'Private Contests'),
                Tab(text: 'Members'),
              ],
            ),
          ),
          floatingActionButton: FloatingActionButton.extended(
            onPressed: () => _showCreateContestSheet(context, ref),
            icon: const Icon(Icons.add_rounded),
            label: const Text('New Contest'),
          ),
          body: TabBarView(
            children: [
              group.contests.isEmpty
                  ? EmptyStateView(
                      icon: Icons.emoji_events_outlined,
                      title: 'No private contests yet',
                      subtitle: 'Create a group contest on an upcoming match so members can compete together.',
                      actionLabel: 'Create Private Contest',
                      onAction: () => _showCreateContestSheet(context, ref),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: group.contests.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 12),
                      itemBuilder: (_, idx) {
                        final contest = group.contests[idx];
                        return Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(child: Text(contest.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                                  FilledButton(
                                    style: FilledButton.styleFrom(minimumSize: const Size(82, 38)),
                                    onPressed: () => _joinGroupContest(context, ref, contest),
                                    child: Text(contest.entryPoints == 0 ? 'Free' : '${contest.entryPoints} VP'),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text('${contest.matchLabel ?? 'Fixture'} · ${contest.prizeLabel}', style: TextStyle(fontSize: 12, color: c.gold, fontWeight: FontWeight.w600)),
                              const SizedBox(height: 8),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('${contest.joinedCount}/${contest.maxParticipants} joined', style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted)),
                                  TextButton(
                                    onPressed: () => context.push('/contests/${contest.id}/leaderboard'),
                                    child: Text('Leaderboard →', style: TextStyle(color: c.brandGreen, fontWeight: FontWeight.w700)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        );
                      },
                    ),
              ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: group.members.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (_, idx) {
                  final m = group.members[idx];
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 18,
                          backgroundColor: c.brandGreenSoft,
                          child: Text(m.name.substring(0, 1).toUpperCase(), style: TextStyle(color: c.brandGreen, fontWeight: FontWeight.w800)),
                        ),
                        const SizedBox(width: 12),
                        Expanded(child: Text(m.name, style: const TextStyle(fontWeight: FontWeight.w700))),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(color: m.role == 'OWNER' ? c.goldSoft : c.surfaceAlt, borderRadius: BorderRadius.circular(8)),
                          child: Text(m.role, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: m.role == 'OWNER' ? c.gold : c.textMuted)),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CreateGroupContestSheet extends StatefulWidget {
  const _CreateGroupContestSheet({required this.matches});
  final List<CricketMatch> matches;

  @override
  State<_CreateGroupContestSheet> createState() => _CreateGroupContestSheetState();
}

class _CreateGroupContestSheetState extends State<_CreateGroupContestSheet> {
  late String _chosenMatchId = widget.matches.first.id;
  final _nameCtrl = TextEditingController();
  final _entryCtrl = TextEditingController(text: '25');
  final _maxCtrl = TextEditingController(text: '20');
  final _prizeCtrl = TextEditingController();
  String? _errorText;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _entryCtrl.dispose();
    _maxCtrl.dispose();
    _prizeCtrl.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _nameCtrl.text.trim();
    final prize = _prizeCtrl.text.trim();
    if (name.length < 2 || prize.length < 2) {
      setState(() => _errorText = 'Enter a contest name and prize label (min 2 chars).');
      return;
    }
    Navigator.of(context).pop((
      matchId: _chosenMatchId,
      name: name,
      entryPoints: int.tryParse(_entryCtrl.text) ?? 0,
      maxParticipants: int.tryParse(_maxCtrl.text) ?? 20,
      prizeLabel: prize,
    ));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return AppBottomSheet(
      title: 'New Private Contest',
      subtitle: 'Pick an upcoming match and set entry rules',
      footer: SheetActionRow(confirmLabel: 'Create Contest', onConfirm: _submit),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'UPCOMING MATCH',
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.6, color: c.textMuted),
          ),
          const SizedBox(height: 8),
          // Horizontal fixture chips keep selection inside the sheet instead of opening a floating dropdown menu.
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: widget.matches.map((m) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text('${m.teamACode} vs ${m.teamBCode}'),
                    selected: m.id == _chosenMatchId,
                    onSelected: (_) => setState(() => _chosenMatchId = m.id),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _nameCtrl,
            textInputAction: TextInputAction.next,
            onChanged: (_) {
              if (_errorText != null) setState(() => _errorText = null);
            },
            decoration: const InputDecoration(
              labelText: 'Contest Name',
              hintText: 'e.g. Sunday Bragging Rights',
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _entryCtrl,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(labelText: 'Entry Credits'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _maxCtrl,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(labelText: 'Max Spots'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _prizeCtrl,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _submit(),
            onChanged: (_) {
              if (_errorText != null) setState(() => _errorText = null);
            },
            decoration: const InputDecoration(
              labelText: 'Prize / Trophy Label',
              hintText: 'e.g. Champion Shield',
            ),
          ),
          if (_errorText != null) ...[
            const SizedBox(height: 8),
            Text(_errorText!, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: c.danger)),
          ],
        ],
      ),
    );
  }
}
