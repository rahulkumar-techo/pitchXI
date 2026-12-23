import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../shared/domain/models.dart';

class DraftTeamState {
  const DraftTeamState({
    this.editingTeamId,
    this.matchId = '',
    this.teamName = '',
    this.selectedPlayers = const [],
    this.captainId,
    this.viceCaptainId,
    this.validationError,
    this.isSaving = false,
  });

  final String? editingTeamId;
  final String matchId;
  final String teamName;
  final List<CricketPlayer> selectedPlayers;
  final String? captainId;
  final String? viceCaptainId;
  final String? validationError;
  final bool isSaving;

  static const int maxPlayers = 11;
  static const int maxCreditTenths = 1000;
  static const int maxPerTeam = 7;

  static const Map<PlayerRole, ({int min, int max})> roleLimits = {
    PlayerRole.wk: (min: 1, max: 4),
    PlayerRole.bat: (min: 3, max: 6),
    PlayerRole.ar: (min: 1, max: 4),
    PlayerRole.bowl: (min: 3, max: 6),
  };

  int get usedCreditTenths => selectedPlayers.fold(0, (sum, p) => sum + (p.credits * 10).round());

  double get creditsRemaining => (maxCreditTenths - usedCreditTenths) / 10.0;

  int countRole(PlayerRole role) => selectedPlayers.where((p) => p.role == role).length;

  Map<String, int> get realTeamCounts {
    final map = <String, int>{};
    for (final p in selectedPlayers) {
      map[p.realTeamCode] = (map[p.realTeamCode] ?? 0) + 1;
    }
    return map;
  }

  bool get isSquadValid {
    if (selectedPlayers.length != maxPlayers || usedCreditTenths > maxCreditTenths) return false;
    return roleLimits.entries.every((e) {
      final count = countRole(e.key);
      return count >= e.value.min && count <= e.value.max;
    });
  }

  bool get isReadyToSave =>
      isSquadValid &&
      teamName.trim().length >= 2 &&
      captainId != null &&
      viceCaptainId != null &&
      captainId != viceCaptainId;

  DraftTeamState copyWith({
    String? editingTeamId,
    bool clearEditingTeamId = false,
    String? matchId,
    String? teamName,
    List<CricketPlayer>? selectedPlayers,
    String? captainId,
    bool clearCaptain = false,
    String? viceCaptainId,
    bool clearViceCaptain = false,
    String? validationError,
    bool clearError = false,
    bool? isSaving,
  }) {
    return DraftTeamState(
      editingTeamId: clearEditingTeamId ? null : (editingTeamId ?? this.editingTeamId),
      matchId: matchId ?? this.matchId,
      teamName: teamName ?? this.teamName,
      selectedPlayers: selectedPlayers ?? this.selectedPlayers,
      captainId: clearCaptain ? null : (captainId ?? this.captainId),
      viceCaptainId: clearViceCaptain ? null : (viceCaptainId ?? this.viceCaptainId),
      validationError: clearError ? null : (validationError ?? this.validationError),
      isSaving: isSaving ?? this.isSaving,
    );
  }
}

class DraftTeamNotifier extends StateNotifier<DraftTeamState> {
  DraftTeamNotifier(this._ref) : super(const DraftTeamState());

  final Ref _ref;

  void initMatch(String matchId) {
    if (state.matchId != matchId || state.editingTeamId != null) {
      state = DraftTeamState(matchId: matchId);
    }
  }

  void initFromExistingTeam(FantasyTeam team) {
    state = DraftTeamState(
      editingTeamId: team.id,
      matchId: team.matchId,
      teamName: team.name,
      selectedPlayers: List<CricketPlayer>.from(team.players),
      captainId: team.captainPlayerId,
      viceCaptainId: team.viceCaptainPlayerId,
    );
  }

  void togglePlayer(CricketPlayer player) {
    if (!player.isAvailable) {
      state = state.copyWith(validationError: '${player.name} is currently marked unavailable.');
      return;
    }

    final exists = state.selectedPlayers.any((p) => p.id == player.id);
    if (exists) {
      final next = state.selectedPlayers.where((p) => p.id != player.id).toList();
      state = state.copyWith(
        selectedPlayers: next,
        clearCaptain: state.captainId == player.id,
        clearViceCaptain: state.viceCaptainId == player.id,
        clearError: true,
      );
      return;
    }

    if (state.selectedPlayers.length >= DraftTeamState.maxPlayers) {
      state = state.copyWith(validationError: '11 players already selected. Deselect one first.');
      return;
    }

    final roleLimit = DraftTeamState.roleLimits[player.role]!;
    if (state.countRole(player.role) >= roleLimit.max) {
      state = state.copyWith(validationError: 'Maximum ${roleLimit.max} ${player.roleLabel} players allowed.');
      return;
    }

    final teamCount = state.realTeamCounts[player.realTeamCode] ?? 0;
    if (teamCount >= DraftTeamState.maxPerTeam) {
      state = state.copyWith(validationError: 'Max ${DraftTeamState.maxPerTeam} players allowed from ${player.realTeamCode}.');
      return;
    }

    if (state.usedCreditTenths + (player.credits * 10).round() > DraftTeamState.maxCreditTenths) {
      state = state.copyWith(validationError: 'Only ${state.creditsRemaining.toStringAsFixed(1)} credits left (${player.credits.toStringAsFixed(1)} needed).');
      return;
    }

    state = state.copyWith(
      selectedPlayers: [...state.selectedPlayers, player],
      clearError: true,
    );
  }

  void setTeamName(String name) => state = state.copyWith(teamName: name, clearError: true);

  void selectCaptain(String playerId) {
    state = state.copyWith(
      captainId: playerId,
      clearViceCaptain: state.viceCaptainId == playerId,
      clearError: true,
    );
  }

  void selectViceCaptain(String playerId) {
    state = state.copyWith(
      viceCaptainId: playerId,
      clearCaptain: state.captainId == playerId,
      clearError: true,
    );
  }

  Future<FantasyTeam?> saveTeam() async {
    if (state.teamName.trim().length < 2) {
      state = state.copyWith(validationError: 'Enter a team name (at least 2 characters).');
      return null;
    }
    if (!state.isReadyToSave) {
      state = state.copyWith(validationError: 'Select 11 valid players, 1 Captain, and 1 Vice-Captain.');
      return null;
    }

    state = state.copyWith(isSaving: true, clearError: true);
    try {
      final payload = {
        'name': state.teamName.trim(),
        'playerIds': state.selectedPlayers.map((p) => p.id).toList(),
        'captainPlayerId': state.captainId,
        'viceCaptainPlayerId': state.viceCaptainId,
      };

      final data = state.editingTeamId != null
          ? await _ref.read(apiClientProvider).patch('/teams/${state.editingTeamId}', data: payload) as Map<String, dynamic>
          : await _ref.read(apiClientProvider).post('/matches/${state.matchId}/teams', data: payload) as Map<String, dynamic>;

      _ref.invalidate(myTeamsProvider);
      if (state.editingTeamId != null) {
        _ref.invalidate(teamDetailProvider(state.editingTeamId!));
      }
      state = const DraftTeamState();
      return FantasyTeam.fromJson(data);
    } catch (e) {
      state = state.copyWith(isSaving: false, validationError: e.toString());
      return null;
    }
  }
}

final draftTeamProvider = StateNotifierProvider<DraftTeamNotifier, DraftTeamState>((ref) => DraftTeamNotifier(ref));

final myTeamsProvider = FutureProvider<List<FantasyTeam>>((ref) async {
  final data = await ref.read(apiClientProvider).get('/users/me/teams') as List<dynamic>;
  return data.map((e) => FantasyTeam.fromJson(e as Map<String, dynamic>)).toList();
});

final teamDetailProvider = FutureProvider.family<FantasyTeam, String>((ref, teamId) async {
  final data = await ref.read(apiClientProvider).get('/teams/$teamId') as Map<String, dynamic>;
  return FantasyTeam.fromJson(data);
});
