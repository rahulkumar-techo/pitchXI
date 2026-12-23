import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/app_bottom_sheet.dart';
import '../../../core/widgets/state_views.dart';
import '../data/groups_provider.dart';

class GroupsScreen extends ConsumerWidget {
  const GroupsScreen({super.key});

  Future<void> _showCreateGroupSheet(BuildContext context, WidgetRef ref) async {
    final result = await showAppBottomSheet<({String name, String description, int maxMembers})>(
      context: context,
      builder: (_) => const _CreateGroupSheet(),
    );
    if (result == null) return;
    try {
      await createGroupAction(
        ref,
        name: result.name,
        description: result.description,
        maxMembers: result.maxMembers,
      );
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Group "${result.name}" created.')));
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _showJoinCodeSheet(BuildContext context, WidgetRef ref) async {
    final code = await showAppBottomSheet<String>(
      context: context,
      builder: (_) => const _JoinGroupCodeSheet(),
    );
    if (code == null || code.length < 4) return;
    try {
      await joinGroupByCodeAction(ref, inviteCode: code);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Joined fantasy group.')));
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final groupsAsync = ref.watch(myGroupsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Fantasy Groups', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          TextButton.icon(
            onPressed: () => _showJoinCodeSheet(context, ref),
            icon: const Icon(Icons.vpn_key_outlined, size: 18),
            label: const Text('Join Code'),
          ),
          IconButton(
            tooltip: 'Create group',
            icon: const Icon(Icons.group_add_outlined),
            onPressed: () => _showCreateGroupSheet(context, ref),
          ),
        ],
      ),
      body: groupsAsync.when(
        loading: () => const MatchListSkeleton(),
        error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(myGroupsProvider)),
        data: (groups) {
          if (groups.isEmpty) {
            return EmptyStateView(
              icon: Icons.groups_3_outlined,
              title: 'No fantasy groups yet',
              subtitle: 'Create a private group for friends or join an existing one with an invite code to run private contests.',
              actionLabel: 'Create Fantasy Group',
              onAction: () => _showCreateGroupSheet(context, ref),
            );
          }

          return Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 840),
              child: RefreshIndicator(
                onRefresh: () async => ref.invalidate(myGroupsProvider),
                child: ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: groups.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, idx) {
                    final g = groups[idx];
                    return Material(
                      color: c.surface,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: c.border)),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => context.push('/groups/${g.id}'),
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(g.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                                        if (g.description != null && g.description!.isNotEmpty)
                                          Text(g.description!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: c.textMuted)),
                                      ],
                                    ),
                                  ),
                                  InkWell(
                                    onTap: () async {
                                      await Clipboard.setData(ClipboardData(text: g.inviteCode));
                                      if (context.mounted) {
                                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Copied invite code ${g.inviteCode}')));
                                      }
                                    },
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                      decoration: BoxDecoration(color: c.goldSoft, borderRadius: BorderRadius.circular(8)),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text(g.inviteCode, style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w800, color: c.gold)),
                                          const SizedBox(width: 4),
                                          Icon(Icons.copy_rounded, size: 13, color: c.gold),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('${g.memberCount}/${g.maxMembers} members · ${g.contestCount} contests', style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted)),
                                  Text('${g.myRole} · Open →', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: c.brandGreen)),
                                ],
                              ),
                            ],
                          ),
                        ),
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

class _CreateGroupSheet extends StatefulWidget {
  const _CreateGroupSheet();

  @override
  State<_CreateGroupSheet> createState() => _CreateGroupSheetState();
}

class _CreateGroupSheetState extends State<_CreateGroupSheet> {
  final _nameCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _maxCtrl = TextEditingController(text: '25');
  String? _errorText;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    _maxCtrl.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _nameCtrl.text.trim();
    if (name.length < 2) {
      setState(() => _errorText = 'Enter at least 2 characters');
      return;
    }
    final max = (int.tryParse(_maxCtrl.text.trim()) ?? 25).clamp(2, 200);
    Navigator.of(context).pop((name: name, description: _descCtrl.text.trim(), maxMembers: max));
  }

  @override
  Widget build(BuildContext context) {
    return AppBottomSheet(
      title: 'Create Fantasy Group',
      subtitle: 'Private league for friends and matchday contests',
      footer: SheetActionRow(confirmLabel: 'Create Group', onConfirm: _submit),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _nameCtrl,
            textInputAction: TextInputAction.next,
            onChanged: (_) {
              if (_errorText != null) setState(() => _errorText = null);
            },
            decoration: InputDecoration(
              labelText: 'Group Name',
              hintText: 'e.g. Office Premier League',
              errorText: _errorText,
              prefixIcon: const Icon(Icons.groups_3_outlined),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _descCtrl,
            textInputAction: TextInputAction.next,
            decoration: const InputDecoration(
              labelText: 'Description (optional)',
              prefixIcon: Icon(Icons.notes_rounded),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _maxCtrl,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Max Members (2-200)',
              prefixIcon: Icon(Icons.people_outline_rounded),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [10, 25, 50, 100].map((size) {
              return ActionChip(
                label: Text('$size members'),
                onPressed: () => setState(() => _maxCtrl.text = '$size'),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

class _JoinGroupCodeSheet extends StatefulWidget {
  const _JoinGroupCodeSheet();

  @override
  State<_JoinGroupCodeSheet> createState() => _JoinGroupCodeSheetState();
}

class _JoinGroupCodeSheetState extends State<_JoinGroupCodeSheet> {
  final _codeCtrl = TextEditingController();
  String? _errorText;

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  void _submit() {
    final code = _codeCtrl.text.trim();
    if (code.length < 4) {
      setState(() => _errorText = 'Enter at least 4 characters');
      return;
    }
    Navigator.of(context).pop(code);
  }

  @override
  Widget build(BuildContext context) {
    return AppBottomSheet(
      title: 'Join Group by Invite Code',
      subtitle: 'Enter the invite code shared by the group owner',
      footer: SheetActionRow(confirmLabel: 'Join Group', onConfirm: _submit),
      child: TextField(
        controller: _codeCtrl,
        textCapitalization: TextCapitalization.characters,
        textInputAction: TextInputAction.done,
        onSubmitted: (_) => _submit(),
        onChanged: (_) {
          if (_errorText != null) setState(() => _errorText = null);
        },
        decoration: InputDecoration(
          labelText: 'Invite Code',
          hintText: 'Enter 8-character code',
          errorText: _errorText,
          prefixIcon: const Icon(Icons.vpn_key_outlined),
        ),
      ),
    );
  }
}
