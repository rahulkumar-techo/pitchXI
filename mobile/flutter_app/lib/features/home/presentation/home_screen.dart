import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/providers/core_providers.dart';
import '../../../core/widgets/country_flag_badge.dart';
import '../../../core/widgets/pitchxi_logo.dart';
import '../../../core/widgets/state_views.dart';
import '../../../core/widgets/team_badge.dart';
import '../../auth/data/auth_provider.dart';
import '../../matches/data/matches_provider.dart';
import '../../shared/domain/models.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  MatchStatus _filter = MatchStatus.upcoming;
  Timer? _clockTimer;
  DateTime _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _clockTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    super.dispose();
  }

  String _formatCountdown(CricketMatch m) {
    if (m.status == MatchStatus.live) return 'LIVE';
    if (m.status == MatchStatus.completed) return 'COMPLETED';
    final diff = m.startsAt.difference(_now);
    if (diff.isNegative) return 'STARTING';
    final h = diff.inHours;
    final min = diff.inMinutes.remainder(60).toString().padLeft(2, '0');
    final sec = diff.inSeconds.remainder(60).toString().padLeft(2, '0');
    if (h >= 24) {
      return '${diff.inDays}d ${h.remainder(24)}h';
    }
    return '${h.toString().padLeft(2, '0')}h ${min}m ${sec}s';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final user = ref.watch(authProvider).user;
    final matchesAsync = ref.watch(matchesProvider(_filter));
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const PitchXiLogo(size: 34, showWordmark: false),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (user != null)
                    Text(user.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: c.textMuted)),
                  const Text('Matches', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'All countries & flags',
            icon: const Icon(Icons.public_rounded),
            onPressed: () => showCountriesDirectorySheet(context),
          ),
          if (user != null)
            InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: () => context.push('/wallet'),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: c.goldSoft,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: c.gold.withValues(alpha: 0.3)),
                ),
                child: Text(
                  '${user.virtualPoints} VP +',
                  style: AppTheme.tabularStyle.copyWith(color: c.gold, fontSize: 12, fontWeight: FontWeight.w800),
                ),
              ),
            ),
          IconButton(
            tooltip: isDark ? 'Switch to light theme' : 'Switch to dark theme',
            icon: Icon(isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
            onPressed: () {
              ref.read(themeModeProvider.notifier).state = isDark ? ThemeMode.light : ThemeMode.dark;
            },
          ),
        ],
      ),
      body: Column(
        children: [
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 920),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: c.surface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: c.border),
                  ),
                  child: Row(
                    children: [
                      _FilterTab(label: 'Upcoming', selected: _filter == MatchStatus.upcoming, onTap: () => setState(() => _filter = MatchStatus.upcoming)),
                      _FilterTab(label: 'Live', selected: _filter == MatchStatus.live, onTap: () => setState(() => _filter = MatchStatus.live)),
                      _FilterTab(label: 'Completed', selected: _filter == MatchStatus.completed, onTap: () => setState(() => _filter = MatchStatus.completed)),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: matchesAsync.when(
              loading: () => const MatchListSkeleton(),
              error: (err, _) => ErrorRetryView(
                message: err.toString(),
                onRetry: () => ref.invalidate(matchesProvider(_filter)),
              ),
              data: (matches) {
                if (matches.isEmpty) {
                  return EmptyStateView(
                    icon: Icons.sports_cricket_outlined,
                    title: 'No ${_filter.name} matches',
                    subtitle: 'Scheduled fixtures for this status will appear here once added by an administrator.',
                    actionLabel: _filter != MatchStatus.upcoming ? 'View Upcoming' : null,
                    onAction: _filter != MatchStatus.upcoming ? () => setState(() => _filter = MatchStatus.upcoming) : null,
                  );
                }

                return Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 920),
                    child: RefreshIndicator(
                      onRefresh: () async => ref.invalidate(matchesProvider(_filter)),
                      child: LayoutBuilder(
                        builder: (_, constraints) {
                          if (constraints.maxWidth >= 660) {
                            return GridView.builder(
                              padding: const EdgeInsets.all(16),
                              gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                                maxCrossAxisExtent: 440,
                                mainAxisExtent: 174,
                                crossAxisSpacing: 14,
                                mainAxisSpacing: 14,
                              ),
                              itemCount: matches.length,
                              itemBuilder: (_, i) => _MatchCard(
                                match: matches[i],
                                statusText: _formatCountdown(matches[i]),
                                onTap: () => context.push('/matches/${matches[i].id}'),
                              ),
                            );
                          }

                          return ListView.separated(
                            padding: const EdgeInsets.all(16),
                            itemCount: matches.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 12),
                            itemBuilder: (_, i) => _MatchCard(
                              match: matches[i],
                              statusText: _formatCountdown(matches[i]),
                              onTap: () => context.push('/matches/${matches[i].id}'),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _MatchCard extends StatelessWidget {
  const _MatchCard({required this.match, required this.statusText, required this.onTap});

  final CricketMatch match;
  final String statusText;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final isLive = match.status == MatchStatus.live;
    final isDone = match.status == MatchStatus.completed;

    return Material(
      color: c.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: isLive ? c.danger.withValues(alpha: 0.45) : c.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      match.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: c.textMuted),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: isLive ? c.dangerSoft : isDone ? c.surfaceAlt : c.brandGreenSoft,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (isLive) ...[
                          Container(width: 6, height: 6, decoration: BoxDecoration(color: c.danger, shape: BoxShape.circle)),
                          const SizedBox(width: 5),
                        ],
                        Text(
                          statusText,
                          style: AppTheme.tabularStyle.copyWith(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: isLive ? c.danger : isDone ? c.textMuted : c.brandGreen,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  TeamBadge(code: match.teamACode, countryCode: match.teamACountryCode, size: 42),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(match.teamACode, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: c.textMuted)),
                        Text(match.teamAName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(color: c.background, borderRadius: BorderRadius.circular(6), border: Border.all(color: c.border)),
                    child: Text('VS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: c.textMuted)),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(match.teamBCode, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: c.textMuted)),
                        Text(match.teamBName, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.end, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  TeamBadge(code: match.teamBCode, countryCode: match.teamBCountryCode, size: 42),
                ],
              ),
              const SizedBox(height: 14),
              Divider(height: 1, color: c.border),
              const SizedBox(height: 10),
              Row(
                children: [
                  Icon(Icons.location_on_outlined, size: 14, color: c.textMuted),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      '${match.venue} · ${DateFormat('MMM d, jm').format(match.startsAt.toLocal())}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: c.textMuted),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '${match.contestCount} ${match.contestCount == 1 ? 'Contest' : 'Contests'}',
                    style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w700, color: c.gold),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FilterTab extends StatelessWidget {
  const _FilterTab({required this.label, required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.symmetric(vertical: 9),
          decoration: BoxDecoration(
            color: selected ? c.brandGreen : Colors.transparent,
            borderRadius: BorderRadius.circular(9),
          ),
          alignment: Alignment.center,
          child: Text(
            label,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: selected ? const Color(0xFF091318) : c.textMuted,
            ),
          ),
        ),
      ),
    );
  }
}
