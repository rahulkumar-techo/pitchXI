import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  calculateAdjustedPoints,
  calculateBasePoints,
  DEFAULT_SCORING_RULES_V1,
  resolveMultiplier,
  sortLeaderboardEntries,
} from './scoring.calculator.js';

const matchIdParams = z.object({ matchId: z.string().uuid() });

export const matchScoringRouter = Router();

matchScoringRouter.get('/:matchId/leaderboard', requireAuth, validateRequest({ params: matchIdParams }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.matchId } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const entries = await prisma.contestParticipant.findMany({
      where: { contest: { matchId: match.id } },
      include: {
        user: { select: { id: true, name: true } },
        fantasyTeam: { select: { id: true, name: true } },
        contest: { select: { id: true, name: true } },
      },
    });

    const ranked = sortLeaderboardEntries(
      entries.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: row.user.name,
        fantasyTeamId: row.fantasyTeamId,
        teamName: row.fantasyTeam.name,
        points: Number(row.points),
        joinedAt: row.joinedAt,
      }))
    );

    sendSuccess(res, { matchId: match.id, entries: ranked });
  } catch (err) {
    next(err);
  }
});

matchScoringRouter.get('/:matchId/points', requireAuth, validateRequest({ params: matchIdParams }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.matchId } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const [teams, performances] = await Promise.all([
      prisma.fantasyTeam.findMany({
        where: { matchId: match.id, userId: req.user!.userId },
        include: { players: { include: { player: true } } },
      }),
      prisma.playerPerformance.findMany({ where: { matchId: match.id } }),
    ]);

    const perfMap = new Map(performances.map((p) => [p.playerId, p]));

    const teamPoints = teams.map((team) => {
      let scaledTotal = 0;
      const players = team.players.map((link) => {
        const perf = perfMap.get(link.playerId);
        const basePoints = perf ? calculateBasePoints(perf, DEFAULT_SCORING_RULES_V1) : 0;
        const multiplier = resolveMultiplier(link.playerId, team.captainPlayerId, team.viceCaptainPlayerId);
        const adjustedPoints = calculateAdjustedPoints(basePoints, multiplier);
        scaledTotal += Math.round(adjustedPoints * 10);
        return {
          playerId: link.player.id,
          name: link.player.name,
          role: link.player.role,
          realTeamCode: link.player.realTeamCode,
          basePoints,
          multiplier,
          adjustedPoints,
        };
      });

      return {
        teamId: team.id,
        teamName: team.name,
        totalPoints: scaledTotal / 10,
        players,
      };
    });

    sendSuccess(res, { matchId: match.id, ruleVersion: DEFAULT_SCORING_RULES_V1.version, teams: teamPoints });
  } catch (err) {
    next(err);
  }
});
