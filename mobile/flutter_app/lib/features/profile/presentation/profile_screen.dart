import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/providers/core_providers.dart';
import '../../../core/widgets/app_bottom_sheet.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../auth/data/auth_provider.dart';
import '../../contests/data/contests_provider.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  Future<void> _editNameSheet(BuildContext context, WidgetRef ref, String currentName) async {
    final next = await showAppBottomSheet<String>(
      context: context,
      builder: (_) => _EditNameSheet(initialName: currentName),
    );
    if (next == null || next.length < 2) return;
    try {
      await ref.read(authProvider.notifier).updateDisplayName(next);
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showAppBottomSheet<bool>(
      context: context,
      builder: (ctx) => AppBottomSheet(
        title: 'Sign out of PitchXI?',
        subtitle: 'You will need to sign back in to manage teams and join virtual contests.',
        footer: SheetActionRow(
          confirmLabel: 'Sign Out',
          destructive: true,
          onConfirm: () => Navigator.of(ctx).pop(true),
        ),
        child: const SizedBox.shrink(),
      ),
    );
    if (confirmed == true) {
      await ref.read(authProvider.notifier).logout();
      if (context.mounted) context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final user = ref.watch(authProvider).user;
    final rulesAsync = ref.watch(activeScoringRulesProvider);
    final themeMode = ref.watch(themeModeProvider);
    final isDark = themeMode == ThemeMode.dark;

    return Scaffold(
      appBar: AppBar(title: const Text('Profile & Settings', style: TextStyle(fontWeight: FontWeight.w800))),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (user != null)
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 26,
                        backgroundColor: c.brandGreen,
                        backgroundImage: (user.avatarUrl != null && user.avatarUrl!.isNotEmpty)
                            ? NetworkImage(user.avatarUrl!)
                            : null,
                        child: (user.avatarUrl == null || user.avatarUrl!.isEmpty)
                            ? Text(
                                user.name.substring(0, 1).toUpperCase(),
                                style: const TextStyle(color: Color(0xFF091318), fontSize: 20, fontWeight: FontWeight.w900),
                              )
                            : null,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(user.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                            Text(user.email, style: TextStyle(fontSize: 12, color: c.textMuted)),
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 8,
                              runSpacing: 4,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Text('${user.virtualPoints} VP available', style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w800, color: c.gold)),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                  decoration: BoxDecoration(color: c.surfaceAlt, borderRadius: BorderRadius.circular(6)),
                                  child: Text(
                                    user.authProvider == 'GOOGLE'
                                        ? 'Google Sign-In'
                                        : user.authProvider == 'LINKED'
                                            ? 'Email + Google'
                                            : 'Email Account',
                                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: c.textMuted),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Edit profile',
                        icon: const Icon(Icons.edit_outlined),
                        onPressed: () => _editNameSheet(context, ref, user.name),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 14),
              Material(
                color: c.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                  side: BorderSide(color: c.border),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    ListTile(
                      leading: Icon(Icons.account_balance_wallet_outlined, color: c.brandGreen),
                      title: const Text('Wallet & Razorpay Top-Up', style: TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('Add balance via Razorpay & view ledger', style: TextStyle(fontSize: 12, color: c.textMuted)),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push('/wallet'),
                    ),
                    Divider(height: 1, color: c.border),
                    ListTile(
                      leading: Icon(Icons.public_rounded, color: c.gold),
                      title: const Text('All Countries & Flags', style: TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('Browse all world countries and codes', style: TextStyle(fontSize: 12, color: c.textMuted)),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => showCountriesDirectorySheet(context),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Material(
                color: c.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                  side: BorderSide(color: c.border),
                ),
                clipBehavior: Clip.antiAlias,
                child: SwitchListTile(
                  title: const Text('Dark Sports Theme', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('Hybrid Dark Navy and Clean Light interface', style: TextStyle(fontSize: 12, color: c.textMuted)),
                  value: isDark,
                  activeThumbColor: c.brandGreen,
                  onChanged: (val) => ref.read(themeModeProvider.notifier).state = val ? ThemeMode.dark : ThemeMode.light,
                ),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                child: rulesAsync.when(
                  loading: () => const Center(child: Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator())),
                  error: (e, _) => Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(child: Text('Unable to load scoring rules: $e', style: TextStyle(fontSize: 12, color: c.danger))),
                      TextButton(onPressed: () => ref.invalidate(activeScoringRulesProvider), child: const Text('Retry')),
                    ],
                  ),
                  data: (rules) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Expanded(
                            child: Text('Active Scoring Rules', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(color: c.brandGreenSoft, borderRadius: BorderRadius.circular(8)),
                            child: Text(rules.version, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: c.brandGreen)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _RuleChip(label: 'Run +${rules.run}'),
                          _RuleChip(label: 'Four +${rules.fourBonus}'),
                          _RuleChip(label: 'Six +${rules.sixBonus}'),
                          _RuleChip(label: 'Wicket +${rules.wicket}'),
                          _RuleChip(label: 'Catch +${rules.catchPts}'),
                          _RuleChip(label: 'Stump +${rules.stumping}'),
                          _RuleChip(label: 'Run Out +${rules.runOut}'),
                          _RuleChip(label: 'Captain ${rules.captainMultiplier}×'),
                          _RuleChip(label: 'VC ${rules.viceCaptainMultiplier}×'),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.border)),
                child: Text(
                  'PitchXI uses virtual points only. No deposits, cash entry fees, monetary prizes, or withdrawals are enabled.',
                  style: TextStyle(fontSize: 12, color: c.textMuted),
                ),
              ),
              const SizedBox(height: 20),
              OutlinedButton.icon(
                onPressed: () => _confirmLogout(context, ref),
                icon: Icon(Icons.logout_rounded, color: c.danger),
                label: Text('Sign Out', style: TextStyle(color: c.danger, fontWeight: FontWeight.w700)),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  side: BorderSide(color: c.danger),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RuleChip extends StatelessWidget {
  const _RuleChip({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(color: c.background, borderRadius: BorderRadius.circular(8), border: Border.all(color: c.border)),
      child: Text(label, style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w600)),
    );
  }
}

class _EditNameSheet extends StatefulWidget {
  const _EditNameSheet({required this.initialName});
  final String initialName;

  @override
  State<_EditNameSheet> createState() => _EditNameSheetState();
}

class _EditNameSheetState extends State<_EditNameSheet> {
  late final TextEditingController _ctrl = TextEditingController(text: widget.initialName);
  String? _errorText;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _submit() {
    final next = _ctrl.text.trim();
    if (next.length < 2) {
      setState(() => _errorText = 'Enter at least 2 characters');
      return;
    }
    Navigator.of(context).pop(next);
  }

  @override
  Widget build(BuildContext context) {
    return AppBottomSheet(
      title: 'Edit Display Name',
      subtitle: 'Shown on contest leaderboards and group rosters',
      footer: SheetActionRow(confirmLabel: 'Save Name', onConfirm: _submit),
      child: TextField(
        controller: _ctrl,
        textCapitalization: TextCapitalization.words,
        textInputAction: TextInputAction.done,
        onSubmitted: (_) => _submit(),
        onChanged: (_) {
          if (_errorText != null) setState(() => _errorText = null);
        },
        decoration: InputDecoration(
          labelText: 'Display Name',
          errorText: _errorText,
          prefixIcon: const Icon(Icons.person_outline_rounded),
        ),
      ),
    );
  }
}
