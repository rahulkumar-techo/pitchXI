import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/player_avatar.dart';
import '../data/team_builder_provider.dart';

class CaptainSelectionScreen extends ConsumerStatefulWidget {
  const CaptainSelectionScreen({super.key});

  @override
  ConsumerState<CaptainSelectionScreen> createState() => _CaptainSelectionScreenState();
}

class _CaptainSelectionScreenState extends ConsumerState<CaptainSelectionScreen> {
  late final TextEditingController _nameCtrl;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: ref.read(draftTeamProvider).teamName);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    ref.read(draftTeamProvider.notifier).setTeamName(_nameCtrl.text);
    final saved = await ref.read(draftTeamProvider.notifier).saveTeam();
    if (saved != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Team "${saved.name}" saved.')),
      );
      context.go('/teams/${saved.id}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final draft = ref.watch(draftTeamProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Captain & Vice-Captain', style: TextStyle(fontWeight: FontWeight.w800))),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextField(
                      controller: _nameCtrl,
                      onChanged: (val) => ref.read(draftTeamProvider.notifier).setTeamName(val),
                      decoration: const InputDecoration(
                        labelText: 'Team Name',
                        hintText: 'Enter a unique team name (min 2 chars)',
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: c.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: c.border),
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.stars_rounded, size: 18, color: c.gold),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Captain earns 2.0× points and Vice-Captain earns 1.5× points. Select two distinct players.',
                              style: TextStyle(fontSize: 12, color: c.textMuted),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (draft.validationError != null) ...[
                      const SizedBox(height: 8),
                      Text(draft.validationError!, style: TextStyle(color: c.danger, fontSize: 12, fontWeight: FontWeight.w700)),
                    ],
                  ],
                ),
              ),
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: draft.selectedPlayers.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, index) {
                    final p = draft.selectedPlayers[index];
                    final isC = draft.captainId == p.id;
                    final isVC = draft.viceCaptainId == p.id;
                    return Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: c.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: isC ? c.gold : isVC ? c.brandGreen : c.border),
                      ),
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
                                    Text('${p.roleLabel} · ${p.credits.toStringAsFixed(1)} Cr', style: AppTheme.tabularStyle.copyWith(fontSize: 12, color: c.textMuted)),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          _MultiplierPill(
                            label: 'C 2×',
                            active: isC,
                            activeColor: c.gold,
                            onTap: () => ref.read(draftTeamProvider.notifier).selectCaptain(p.id),
                          ),
                          const SizedBox(width: 8),
                          _MultiplierPill(
                            label: 'VC 1.5×',
                            active: isVC,
                            activeColor: c.brandGreen,
                            onTap: () => ref.read(draftTeamProvider.notifier).selectViceCaptain(p.id),
                          ),
                        ],
                      ),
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
          child: FilledButton(
            onPressed: draft.isReadyToSave && !draft.isSaving ? _save : null,
            child: draft.isSaving
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4))
                : Text(draft.editingTeamId != null ? 'Update Fantasy XI' : 'Save Fantasy XI'),
          ),
        ),
      ),
    );
  }
}

class _MultiplierPill extends StatelessWidget {
  const _MultiplierPill({required this.label, required this.active, required this.activeColor, required this.onTap});
  final String label;
  final bool active;
  final Color activeColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: active ? activeColor : c.background,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: active ? activeColor : c.border),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w800,
            color: active ? const Color(0xFF091318) : c.textMuted,
          ),
        ),
      ),
    );
  }
}
