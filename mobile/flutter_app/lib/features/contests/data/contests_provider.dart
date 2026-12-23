import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../auth/data/auth_provider.dart';
import '../../shared/domain/models.dart';

final allContestsProvider = FutureProvider<List<VirtualContest>>((ref) async {
  final data = await ref.read(apiClientProvider).get('/contests') as List<dynamic>;
  return data.map((e) => VirtualContest.fromJson(e as Map<String, dynamic>)).toList();
});

final matchContestsProvider = FutureProvider.family<List<VirtualContest>, String>((ref, matchId) async {
  final data = await ref.read(apiClientProvider).get('/matches/$matchId/contests') as List<dynamic>;
  return data.map((e) => VirtualContest.fromJson(e as Map<String, dynamic>)).toList();
});

final contestDetailProvider = FutureProvider.family<VirtualContest, String>((ref, contestId) async {
  final data = await ref.read(apiClientProvider).get('/contests/$contestId') as Map<String, dynamic>;
  return VirtualContest.fromJson(data);
});

final contestLeaderboardProvider = FutureProvider.family<({String tieBreaker, String? contestName, List<LeaderboardEntry> entries}), String>(
  (ref, contestId) async {
    final data = await ref.read(apiClientProvider).get('/contests/$contestId/leaderboard') as Map<String, dynamic>;
    final rawEntries = data['entries'] as List<dynamic>;
    final contestMap = data['contest'] as Map<String, dynamic>?;
    return (
      tieBreaker: data['tieBreaker'] as String,
      contestName: contestMap?['name'] as String?,
      entries: rawEntries.map((e) => LeaderboardEntry.fromJson(e as Map<String, dynamic>)).toList(),
    );
  },
);

final entryBreakdownProvider = FutureProvider.family<EntryBreakdown, ({String contestId, String entryId})>(
  (ref, args) async {
    final data = await ref
        .read(apiClientProvider)
        .get('/contests/${args.contestId}/entries/${args.entryId}/breakdown') as Map<String, dynamic>;
    return EntryBreakdown.fromJson(data);
  },
);

final activeScoringRulesProvider = FutureProvider<ScoringRulesSnapshot>((ref) async {
  final data = await ref.read(apiClientProvider).get('/scoring-rules/active') as Map<String, dynamic>;
  return ScoringRulesSnapshot.fromJson(data);
});

Future<void> joinContestAction(WidgetRef ref, {required String contestId, required String teamId}) async {
  await ref.read(apiClientProvider).post('/contests/$contestId/join', data: {'teamId': teamId});
  await ref.read(authProvider.notifier).refreshUser();
  ref.invalidate(allContestsProvider);
  ref.invalidate(matchContestsProvider);
  ref.invalidate(contestDetailProvider(contestId));
  ref.invalidate(contestLeaderboardProvider(contestId));
}
