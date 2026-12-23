enum MatchStatus { upcoming, live, completed, cancelled }

enum PlayerRole { wk, bat, ar, bowl }

class AuthUser {
  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.virtualPoints,
    this.authProvider = 'LOCAL',
    this.avatarUrl,
  });

  final String id;
  final String name;
  final String email;
  final String role;
  final int virtualPoints;
  final String authProvider;
  final String? avatarUrl;

  AuthUser copyWith({String? name, int? virtualPoints, String? authProvider, String? avatarUrl}) => AuthUser(
        id: id,
        name: name ?? this.name,
        email: email,
        role: role,
        virtualPoints: virtualPoints ?? this.virtualPoints,
        authProvider: authProvider ?? this.authProvider,
        avatarUrl: avatarUrl ?? this.avatarUrl,
      );

  factory AuthUser.fromJson(Map<String, dynamic> json) => AuthUser(
        id: json['id'] as String,
        name: json['name'] as String,
        email: json['email'] as String,
        role: json['role'] as String,
        virtualPoints: (json['virtualPoints'] as num).toInt(),
        authProvider: (json['authProvider'] as String?) ?? 'LOCAL',
        avatarUrl: json['avatarUrl'] as String?,
      );
}

class CricketMatch {
  const CricketMatch({
    required this.id,
    required this.title,
    required this.teamAName,
    required this.teamBName,
    required this.teamACode,
    required this.teamBCode,
    this.teamACountryCode,
    this.teamBCountryCode,
    required this.venue,
    required this.startsAt,
    required this.status,
    required this.contestCount,
  });

  final String id;
  final String title;
  final String teamAName;
  final String teamBName;
  final String teamACode;
  final String teamBCode;
  final String? teamACountryCode;
  final String? teamBCountryCode;
  final String venue;
  final DateTime startsAt;
  final MatchStatus status;
  final int contestCount;

  factory CricketMatch.fromJson(Map<String, dynamic> json) {
    final rawStatus = (json['status'] as String).toUpperCase();
    final status = switch (rawStatus) {
      'LIVE' => MatchStatus.live,
      'COMPLETED' => MatchStatus.completed,
      'CANCELLED' => MatchStatus.cancelled,
      _ => MatchStatus.upcoming,
    };
    final countMap = json['_count'] as Map<String, dynamic>?;
    return CricketMatch(
      id: json['id'] as String,
      title: json['title'] as String,
      teamAName: json['teamAName'] as String,
      teamBName: json['teamBName'] as String,
      teamACode: json['teamACode'] as String,
      teamBCode: json['teamBCode'] as String,
      teamACountryCode: json['teamACountryCode'] as String?,
      teamBCountryCode: json['teamBCountryCode'] as String?,
      venue: json['venue'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
      status: status,
      contestCount: (countMap?['contests'] as num?)?.toInt() ?? 0,
    );
  }
}

class CricketPlayer {
  const CricketPlayer({
    required this.id,
    required this.matchId,
    required this.realTeamCode,
    this.countryCode,
    required this.name,
    required this.role,
    required this.credits,
    required this.isAvailable,
    this.imageUrl,
  });

  final String id;
  final String matchId;
  final String realTeamCode;
  final String? countryCode;
  final String name;
  final PlayerRole role;
  final double credits;
  final bool isAvailable;
  final String? imageUrl;

  String get roleLabel => switch (role) {
        PlayerRole.wk => 'WK',
        PlayerRole.bat => 'BAT',
        PlayerRole.ar => 'AR',
        PlayerRole.bowl => 'BOWL',
      };

  factory CricketPlayer.fromJson(Map<String, dynamic> json) {
    final rawRole = (json['role'] as String).toUpperCase();
    final role = switch (rawRole) {
      'WK' => PlayerRole.wk,
      'AR' => PlayerRole.ar,
      'BOWL' => PlayerRole.bowl,
      _ => PlayerRole.bat,
    };
    return CricketPlayer(
      id: json['id'] as String,
      matchId: (json['matchId'] as String?) ?? '',
      realTeamCode: json['realTeamCode'] as String,
      countryCode: json['countryCode'] as String?,
      name: json['name'] as String,
      role: role,
      credits: (json['credits'] as num).toDouble(),
      isAvailable: (json['isAvailable'] as bool?) ?? true,
      imageUrl: json['imageUrl'] as String?,
    );
  }
}

class FantasyTeam {
  const FantasyTeam({
    required this.id,
    required this.matchId,
    required this.name,
    required this.captainPlayerId,
    required this.viceCaptainPlayerId,
    required this.players,
    this.matchCodeLabel,
    this.matchStatus,
  });

  final String id;
  final String matchId;
  final String name;
  final String captainPlayerId;
  final String viceCaptainPlayerId;
  final List<CricketPlayer> players;
  final String? matchCodeLabel;
  final String? matchStatus;

  bool get isEditable => (matchStatus ?? 'UPCOMING').toUpperCase() == 'UPCOMING';

  factory FantasyTeam.fromJson(Map<String, dynamic> json) {
    final rawPlayers = json['players'] as List<dynamic>;
    final matchObj = json['match'] as Map<String, dynamic>?;
    return FantasyTeam(
      id: json['id'] as String,
      matchId: json['matchId'] as String,
      name: json['name'] as String,
      captainPlayerId: json['captainPlayerId'] as String,
      viceCaptainPlayerId: json['viceCaptainPlayerId'] as String,
      players: rawPlayers.map((e) => CricketPlayer.fromJson(e as Map<String, dynamic>)).toList(),
      matchCodeLabel: matchObj != null ? '${matchObj['teamACode']} vs ${matchObj['teamBCode']}' : null,
      matchStatus: matchObj?['status'] as String?,
    );
  }
}

class VirtualContest {
  const VirtualContest({
    required this.id,
    required this.matchId,
    required this.name,
    required this.category,
    required this.entryPoints,
    required this.maxParticipants,
    required this.joinedCount,
    required this.prizeLabel,
    required this.status,
    required this.scoringRuleVersion,
    this.matchLabel,
    this.joinedTeamIds = const [],
  });

  final String id;
  final String matchId;
  final String name;
  final String category;
  final int entryPoints;
  final int maxParticipants;
  final int joinedCount;
  final String prizeLabel;
  final String status;
  final String scoringRuleVersion;
  final String? matchLabel;
  final List<String> joinedTeamIds;

  factory VirtualContest.fromJson(Map<String, dynamic> json) {
    final entries = json['myEntries'] as List<dynamic>? ?? const [];
    final matchObj = json['match'] as Map<String, dynamic>?;
    return VirtualContest(
      id: json['id'] as String,
      matchId: json['matchId'] as String,
      name: json['name'] as String,
      category: json['category'] as String,
      entryPoints: (json['entryPoints'] as num).toInt(),
      maxParticipants: (json['maxParticipants'] as num).toInt(),
      joinedCount: (json['joinedCount'] as num).toInt(),
      prizeLabel: json['prizeLabel'] as String,
      status: json['status'] as String,
      scoringRuleVersion: json['scoringRuleVersion'] as String,
      matchLabel: matchObj != null ? '${matchObj['teamACode']} vs ${matchObj['teamBCode']}' : null,
      joinedTeamIds: entries.map((e) => (e as Map<String, dynamic>)['fantasyTeamId'] as String).toList(),
    );
  }
}

class LeaderboardEntry {
  const LeaderboardEntry({
    required this.id,
    required this.userId,
    required this.userName,
    required this.fantasyTeamId,
    required this.teamName,
    required this.points,
    required this.rank,
  });

  final String id;
  final String userId;
  final String userName;
  final String fantasyTeamId;
  final String teamName;
  final double points;
  final int rank;

  factory LeaderboardEntry.fromJson(Map<String, dynamic> json) => LeaderboardEntry(
        id: json['id'] as String,
        userId: json['userId'] as String,
        userName: json['userName'] as String,
        fantasyTeamId: json['fantasyTeamId'] as String,
        teamName: json['teamName'] as String,
        points: (json['points'] as num).toDouble(),
        rank: (json['rank'] as num).toInt(),
      );
}

class PlayerPointsBreakdown {
  const PlayerPointsBreakdown({
    required this.playerId,
    required this.name,
    required this.role,
    required this.realTeamCode,
    this.countryCode,
    this.imageUrl,
    required this.isCaptain,
    required this.isViceCaptain,
    required this.basePoints,
    required this.multiplier,
    required this.adjustedPoints,
  });

  final String playerId;
  final String name;
  final String role;
  final String realTeamCode;
  final String? countryCode;
  final String? imageUrl;
  final bool isCaptain;
  final bool isViceCaptain;
  final double basePoints;
  final double multiplier;
  final double adjustedPoints;

  factory PlayerPointsBreakdown.fromJson(Map<String, dynamic> json) => PlayerPointsBreakdown(
        playerId: json['playerId'] as String,
        name: json['name'] as String,
        role: json['role'] as String,
        realTeamCode: json['realTeamCode'] as String,
        countryCode: json['countryCode'] as String?,
        imageUrl: json['imageUrl'] as String?,
        isCaptain: json['isCaptain'] as bool,
        isViceCaptain: json['isViceCaptain'] as bool,
        basePoints: (json['basePoints'] as num).toDouble(),
        multiplier: (json['multiplier'] as num).toDouble(),
        adjustedPoints: (json['adjustedPoints'] as num).toDouble(),
      );
}

class EntryBreakdown {
  const EntryBreakdown({
    required this.entryId,
    required this.teamName,
    required this.userName,
    required this.totalPoints,
    required this.ruleVersion,
    required this.players,
  });

  final String entryId;
  final String teamName;
  final String userName;
  final double totalPoints;
  final String ruleVersion;
  final List<PlayerPointsBreakdown> players;

  factory EntryBreakdown.fromJson(Map<String, dynamic> json) {
    final raw = json['players'] as List<dynamic>;
    return EntryBreakdown(
      entryId: json['entryId'] as String,
      teamName: json['teamName'] as String,
      userName: json['userName'] as String,
      totalPoints: (json['totalPoints'] as num).toDouble(),
      ruleVersion: json['ruleVersion'] as String,
      players: raw.map((e) => PlayerPointsBreakdown.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}

class ScoringRulesSnapshot {
  const ScoringRulesSnapshot({
    required this.version,
    required this.run,
    required this.fourBonus,
    required this.sixBonus,
    required this.wicket,
    required this.catchPts,
    required this.stumping,
    required this.runOut,
    required this.captainMultiplier,
    required this.viceCaptainMultiplier,
  });

  final String version;
  final int run;
  final int fourBonus;
  final int sixBonus;
  final int wicket;
  final int catchPts;
  final int stumping;
  final int runOut;
  final double captainMultiplier;
  final double viceCaptainMultiplier;

  factory ScoringRulesSnapshot.fromJson(Map<String, dynamic> json) {
    final rules = json['rules'] as Map<String, dynamic>;
    return ScoringRulesSnapshot(
      version: json['version'] as String,
      run: (rules['run'] as num).toInt(),
      fourBonus: (rules['fourBonus'] as num).toInt(),
      sixBonus: (rules['sixBonus'] as num).toInt(),
      wicket: (rules['wicket'] as num).toInt(),
      catchPts: (rules['catch'] as num).toInt(),
      stumping: (rules['stumping'] as num).toInt(),
      runOut: (rules['runOut'] as num).toInt(),
      captainMultiplier: (rules['captainMultiplier'] as num).toDouble(),
      viceCaptainMultiplier: (rules['viceCaptainMultiplier'] as num).toDouble(),
    );
  }
}

class FantasyGroupSummary {
  const FantasyGroupSummary({
    required this.id,
    required this.name,
    this.description,
    required this.inviteCode,
    required this.maxMembers,
    required this.memberCount,
    required this.contestCount,
    required this.myRole,
    required this.ownerName,
  });

  final String id;
  final String name;
  final String? description;
  final String inviteCode;
  final int maxMembers;
  final int memberCount;
  final int contestCount;
  final String myRole;
  final String ownerName;

  factory FantasyGroupSummary.fromJson(Map<String, dynamic> json) => FantasyGroupSummary(
        id: json['id'] as String,
        name: json['name'] as String,
        description: json['description'] as String?,
        inviteCode: json['inviteCode'] as String,
        maxMembers: (json['maxMembers'] as num).toInt(),
        memberCount: (json['memberCount'] as num).toInt(),
        contestCount: (json['contestCount'] as num).toInt(),
        myRole: json['myRole'] as String,
        ownerName: json['ownerName'] as String,
      );
}

class GroupMemberRow {
  const GroupMemberRow({
    required this.id,
    required this.userId,
    required this.name,
    required this.role,
  });

  final String id;
  final String userId;
  final String name;
  final String role;

  factory GroupMemberRow.fromJson(Map<String, dynamic> json) => GroupMemberRow(
        id: json['id'] as String,
        userId: json['userId'] as String,
        name: json['name'] as String,
        role: json['role'] as String,
      );
}

class FantasyGroupDetail {
  const FantasyGroupDetail({
    required this.id,
    required this.name,
    this.description,
    required this.inviteCode,
    required this.maxMembers,
    required this.myRole,
    required this.members,
    required this.contests,
  });

  final String id;
  final String name;
  final String? description;
  final String inviteCode;
  final int maxMembers;
  final String myRole;
  final List<GroupMemberRow> members;
  final List<VirtualContest> contests;

  factory FantasyGroupDetail.fromJson(Map<String, dynamic> json) => FantasyGroupDetail(
        id: json['id'] as String,
        name: json['name'] as String,
        description: json['description'] as String?,
        inviteCode: json['inviteCode'] as String,
        maxMembers: (json['maxMembers'] as num).toInt(),
        myRole: json['myRole'] as String,
        members: (json['members'] as List<dynamic>).map((e) => GroupMemberRow.fromJson(e as Map<String, dynamic>)).toList(),
        contests: (json['contests'] as List<dynamic>).map((e) => VirtualContest.fromJson(e as Map<String, dynamic>)).toList(),
      );
}

class PaymentTransactionRow {
  const PaymentTransactionRow({
    required this.id,
    required this.razorpayOrderId,
    this.razorpayPaymentId,
    required this.amountPaise,
    required this.currency,
    required this.creditsAwarded,
    required this.status,
    required this.createdAt,
  });

  final String id;
  final String razorpayOrderId;
  final String? razorpayPaymentId;
  final int amountPaise;
  final String currency;
  final int creditsAwarded;
  final String status;
  final DateTime createdAt;

  factory PaymentTransactionRow.fromJson(Map<String, dynamic> json) => PaymentTransactionRow(
        id: json['id'] as String,
        razorpayOrderId: json['razorpayOrderId'] as String,
        razorpayPaymentId: json['razorpayPaymentId'] as String?,
        amountPaise: (json['amountPaise'] as num).toInt(),
        currency: json['currency'] as String,
        creditsAwarded: (json['creditsAwarded'] as num).toInt(),
        status: json['status'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}

class WalletLedgerRow {
  const WalletLedgerRow({
    required this.id,
    required this.deltaAmount,
    required this.balanceAfter,
    required this.type,
    required this.description,
    required this.createdAt,
  });

  final String id;
  final int deltaAmount;
  final int balanceAfter;
  final String type;
  final String description;
  final DateTime createdAt;

  factory WalletLedgerRow.fromJson(Map<String, dynamic> json) => WalletLedgerRow(
        id: json['id'] as String,
        deltaAmount: (json['deltaAmount'] as num).toInt(),
        balanceAfter: (json['balanceAfter'] as num).toInt(),
        type: json['type'] as String,
        description: json['description'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}

class WalletOverview {
  const WalletOverview({
    required this.balance,
    required this.razorpayConfigured,
    required this.transactions,
    required this.ledger,
  });

  final int balance;
  final bool razorpayConfigured;
  final List<PaymentTransactionRow> transactions;
  final List<WalletLedgerRow> ledger;

  factory WalletOverview.fromJson(Map<String, dynamic> json) => WalletOverview(
        balance: (json['balance'] as num).toInt(),
        razorpayConfigured: json['razorpayConfigured'] as bool,
        transactions: (json['transactions'] as List<dynamic>).map((e) => PaymentTransactionRow.fromJson(e as Map<String, dynamic>)).toList(),
        ledger: (json['ledger'] as List<dynamic>).map((e) => WalletLedgerRow.fromJson(e as Map<String, dynamic>)).toList(),
      );
}

class RazorpayOrderPayload {
  const RazorpayOrderPayload({
    required this.orderId,
    required this.amountPaise,
    required this.currency,
    required this.creditsAwarded,
    required this.keyId,
  });

  final String orderId;
  final int amountPaise;
  final String currency;
  final int creditsAwarded;
  final String keyId;

  factory RazorpayOrderPayload.fromJson(Map<String, dynamic> json) => RazorpayOrderPayload(
        orderId: json['orderId'] as String,
        amountPaise: (json['amountPaise'] as num).toInt(),
        currency: json['currency'] as String,
        creditsAwarded: (json['creditsAwarded'] as num).toInt(),
        keyId: json['keyId'] as String,
      );
}
