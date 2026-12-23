import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../shared/domain/models.dart';

final myGroupsProvider = FutureProvider<List<FantasyGroupSummary>>((ref) async {
  final data = await ref.read(apiClientProvider).get('/groups/me') as List<dynamic>;
  return data.map((e) => FantasyGroupSummary.fromJson(e as Map<String, dynamic>)).toList();
});

final groupDetailProvider = FutureProvider.family<FantasyGroupDetail, String>((ref, groupId) async {
  final data = await ref.read(apiClientProvider).get('/groups/$groupId') as Map<String, dynamic>;
  return FantasyGroupDetail.fromJson(data);
});

Future<void> createGroupAction(WidgetRef ref, {required String name, String? description, required int maxMembers}) async {
  await ref.read(apiClientProvider).post(
    '/groups',
    data: {
      'name': name.trim(),
      if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
      'maxMembers': maxMembers,
    },
  );
  ref.invalidate(myGroupsProvider);
}

Future<void> joinGroupByCodeAction(WidgetRef ref, {required String inviteCode}) async {
  await ref.read(apiClientProvider).post('/groups/join', data: {'inviteCode': inviteCode.trim().toUpperCase()});
  ref.invalidate(myGroupsProvider);
}

Future<void> createGroupContestAction(
  WidgetRef ref, {
  required String groupId,
  required String matchId,
  required String name,
  required String category,
  required int entryPoints,
  required int maxParticipants,
  required String prizeLabel,
}) async {
  await ref.read(apiClientProvider).post(
    '/groups/$groupId/contests',
    data: {
      'matchId': matchId,
      'name': name.trim(),
      'category': category,
      'entryPoints': entryPoints,
      'maxParticipants': maxParticipants,
      'prizeLabel': prizeLabel.trim(),
    },
  );
  ref.invalidate(groupDetailProvider(groupId));
  ref.invalidate(myGroupsProvider);
}
