import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../shared/domain/models.dart';

final matchesProvider = FutureProvider.family<List<CricketMatch>, MatchStatus>((ref, status) async {
  final queryStatus = status.name.toUpperCase();
  final data = await ref.read(apiClientProvider).get('/matches', query: {'status': queryStatus, 'limit': 20}) as List<dynamic>;
  return data.map((e) => CricketMatch.fromJson(e as Map<String, dynamic>)).toList();
});

final matchDetailProvider = FutureProvider.family<CricketMatch, String>((ref, matchId) async {
  final data = await ref.read(apiClientProvider).get('/matches/$matchId') as Map<String, dynamic>;
  return CricketMatch.fromJson(data);
});

final matchPlayersProvider = FutureProvider.family<List<CricketPlayer>, String>((ref, matchId) async {
  final data = await ref.read(apiClientProvider).get('/matches/$matchId/players') as List<dynamic>;
  return data.map((e) => CricketPlayer.fromJson(e as Map<String, dynamic>)).toList();
});
