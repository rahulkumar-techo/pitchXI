import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  calculateAdjustedPoints,
  calculateBasePoints,
  DEFAULT_SCORING_RULES_V1,
  resolveMultiplier,
  ScoringRulesConfig,
  sortLeaderboardEntries,
} from './scoring.calculator.js';

export async function recalculateMatchScores(matchId: string, adminUserId: string) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const activeRuleRow = await tx.scoringRuleSet.findFirst({ where: { isActive: true } });
    const rules: ScoringRulesConfig = activeRuleRow
      ? { ...(activeRuleRow.rulesJson as unknown as ScoringRulesConfig), version: activeRuleRow.version }
      : DEFAULT_SCORING_RULES_V1;

    const performances = await tx.playerPerformance.findMany({ where: { matchId } });
    const perfMap = new Map(performances.map((p) => [p.playerId, p]));

    const teams = await tx.fantasyTeam.findMany({
      where: { matchId },
      include: { players: true },
    });

    const teamTotals = new Map<string, number>();

    for (const team of teams) {
      let scaledTeamTotal = 0;

      for (const link of team.players) {
        const perf = perfMap.get(link.playerId);
        if (!perf) continue;

        const sourceEventId = perf.sourceEventId ?? `snapshot-${perf.id}-${perf.updatedAt.toISOString()}`;
        const basePoints = calculateBasePoints(perf, rules);
        const multiplier = resolveMultiplier(link.playerId, team.captainPlayerId, team.viceCaptainPlayerId, rules);
        const totalPoints = calculateAdjustedPoints(basePoints, multiplier);
        scaledTeamTotal += Math.round(totalPoints * 10);

        // Upsert ledger row keyed by (fantasyTeamId, playerId, sourceEventId, scoringRuleVersion) for idempotency
        await tx.pointLedger.upsert({
          where: {
            fantasyTeamId_playerId_sourceEventId_scoringRuleVersion: {
              fantasyTeamId: team.id,
              playerId: link.playerId,
              sourceEventId,
              scoringRuleVersion: rules.version,
            },
          },
          update: { basePoints, multiplier, totalPoints },
          create: {
            fantasyTeamId: team.id,
            playerId: link.playerId,
            sourceEventId,
            basePoints,
            multiplier,
            totalPoints,
            scoringRuleVersion: rules.version,
          },
        });
      }

      teamTotals.set(team.id, scaledTeamTotal / 10);
    }

    const contests = await tx.contest.findMany({
      where: { matchId },
      include: {
        entries: {
          include: {
            user: { select: { id: true, name: true } },
            fantasyTeam: { select: { id: true, name: true } },
          },
        },
      },
    });

    for (const contest of contests) {
      const updatedRows = contest.entries.map((entry) => ({
        id: entry.id,
        userId: entry.userId,
        userName: entry.user.name,
        fantasyTeamId: entry.fantasyTeamId,
        teamName: entry.fantasyTeam.name,
        points: teamTotals.get(entry.fantasyTeamId) ?? 0,
        joinedAt: entry.joinedAt,
      }));

      const ranked = sortLeaderboardEntries(updatedRows);
      for (const row of ranked) {
        await tx.contestParticipant.update({
          where: { id: row.id },
          data: { points: row.points, rank: row.rank },
        });
      }
    }

    await tx.adminAuditLog.create({
      data: {
        adminUserId,
        action: 'RECALCULATE_SCORES',
        target: `Match ${match.teamACode} vs ${match.teamBCode}`,
        details: { matchId, ruleVersion: rules.version, teamsProcessed: teams.length },
      },
    });

    return { matchId, ruleVersion: rules.version, teamsProcessed: teams.length, contestsUpdated: contests.length };
  });
}
