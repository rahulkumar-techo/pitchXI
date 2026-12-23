import { NextFunction, Request, Response, Router } from 'express';
import { ContestCategory, Prisma } from '@prisma/client';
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
  ScoringRulesConfig,
  sortLeaderboardEntries,
} from '../scoring/scoring.calculator.js';

const contestIdParams = z.object({ contestId: z.string().uuid() });
const entryBreakdownParams = z.object({ contestId: z.string().uuid(), entryId: z.string().uuid() });
const listContestsQuery = z.object({
  category: z.nativeEnum(ContestCategory).optional(),
  matchId: z.string().uuid().optional(),
});
const joinContestSchema = z.object({ teamId: z.string().uuid() });
const leaderboardQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const contestsRouter = Router();

contestsRouter.get('/', requireAuth, validateRequest({ query: listContestsQuery }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = req.query.category as ContestCategory | undefined;
    const matchId = typeof req.query.matchId === 'string' ? req.query.matchId : undefined;
    const contests = await prisma.contest.findMany({
      where: {
        groupId: null,
        ...(category ? { category } : {}),
        ...(matchId ? { matchId } : {}),
        match: { status: { in: ['UPCOMING', 'LIVE'] } },
      },
      orderBy: [{ match: { startsAt: 'asc' } }, { entryPoints: 'asc' }],
      include: {
        match: {
          select: { id: true, title: true, teamACode: true, teamBCode: true, startsAt: true, status: true },
        },
        _count: { select: { entries: true } },
        entries: {
          where: { userId: req.user!.userId },
          select: { id: true, fantasyTeamId: true },
        },
      },
    });

    sendSuccess(
      res,
      contests.map((c) => ({
        id: c.id,
        matchId: c.matchId,
        name: c.name,
        category: c.category,
        entryPoints: c.entryPoints,
        maxParticipants: c.maxParticipants,
        joinedCount: c._count.entries,
        prizeLabel: c.prizeLabel,
        status: c.status,
        scoringRuleVersion: c.scoringRuleVersion,
        match: c.match,
        myEntries: c.entries,
      }))
    );
  } catch (err) {
    next(err);
  }
});

contestsRouter.get('/:contestId', requireAuth, validateRequest({ params: contestIdParams }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contest = await prisma.contest.findUnique({
      where: { id: req.params.contestId },
      include: {
        match: true,
        _count: { select: { entries: true } },
        entries: {
          where: { userId: req.user!.userId },
          select: { id: true, fantasyTeamId: true, points: true, rank: true, joinedAt: true },
        },
      },
    });
    if (!contest) throw new AppError(404, 'CONTEST_NOT_FOUND', 'Contest not found.');

    sendSuccess(res, {
      id: contest.id,
      matchId: contest.matchId,
      name: contest.name,
      category: contest.category,
      entryPoints: contest.entryPoints,
      maxParticipants: contest.maxParticipants,
      joinedCount: contest._count.entries,
      prizeLabel: contest.prizeLabel,
      status: contest.status,
      scoringRuleVersion: contest.scoringRuleVersion,
      match: contest.match,
      myEntries: contest.entries.map((e) => ({ ...e, points: Number(e.points) })),
    });
  } catch (err) {
    next(err);
  }
});

contestsRouter.post(
  '/:contestId/join',
  requireAuth,
  validateRequest({ params: contestIdParams, body: joinContestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;
      const { contestId } = req.params;
      const { teamId } = req.body;

      const entry = await prisma.$transaction(async (tx) => {
        // Lock the contest row inside PostgreSQL so concurrent joins cannot exceed capacity
        await tx.$queryRaw`SELECT id FROM "Contest" WHERE id = ${contestId} FOR UPDATE`;

        const contest = await tx.contest.findUnique({
          where: { id: contestId },
          include: { match: true, _count: { select: { entries: true } } },
        });
        if (!contest) throw new AppError(404, 'CONTEST_NOT_FOUND', 'Contest not found.');
        if (contest.groupId) {
          const member = await tx.fantasyGroupMember.findUnique({
            where: { groupId_userId: { groupId: contest.groupId, userId } },
          });
          if (!member) {
            throw new AppError(403, 'GROUP_MEMBERSHIP_REQUIRED', 'Join the fantasy group before entering its private contest.');
          }
        }
        if (contest.status !== 'OPEN' || contest.match.status !== 'UPCOMING') {
          throw new AppError(409, 'CONTEST_LOCKED', 'This contest is closed for new entries.');
        }
        if (contest._count.entries >= contest.maxParticipants) {
          throw new AppError(409, 'CONTEST_FULL', 'Contest capacity has been reached.');
        }

        const team = await tx.fantasyTeam.findUnique({ where: { id: teamId } });
        if (!team) throw new AppError(404, 'TEAM_NOT_FOUND', 'Fantasy team not found.');
        if (team.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'You can only join with your own team.');
        if (team.matchId !== contest.matchId) {
          throw new AppError(422, 'TEAM_MATCH_MISMATCH', 'Selected team belongs to a different match.');
        }

        const duplicate = await tx.contestParticipant.findUnique({
          where: { contestId_userId_fantasyTeamId: { contestId, userId, fantasyTeamId: teamId } },
        });
        if (duplicate) {
          throw new AppError(409, 'DUPLICATE_ENTRY', 'This team has already joined the contest.');
        }

        const user = await tx.user.findUnique({ where: { id: userId } });
        if (!user || user.virtualPoints < contest.entryPoints) {
          throw new AppError(422, 'INSUFFICIENT_VIRTUAL_POINTS', 'Insufficient virtual points to enter this contest.');
        }

        if (contest.entryPoints > 0) {
          const updatedUser = await tx.user.update({
            where: { id: userId },
            data: { virtualPoints: { decrement: contest.entryPoints } },
            select: { virtualPoints: true },
          });
          await tx.walletLedger.create({
            data: {
              userId,
              deltaAmount: -contest.entryPoints,
              balanceAfter: updatedUser.virtualPoints,
              type: 'DEBIT_CONTEST_ENTRY',
              referenceId: contest.id,
              description: `Contest entry: ${contest.name}`,
            },
          });
        }

        return tx.contestParticipant.create({
          data: { contestId, userId, fantasyTeamId: teamId },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

      sendSuccess(res, { ...entry, points: Number(entry.points) }, null, 201);
    } catch (err) {
      next(err);
    }
  }
);

contestsRouter.get(
  '/:contestId/leaderboard',
  requireAuth,
  validateRequest({ params: contestIdParams, query: leaderboardQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const contest = await prisma.contest.findUnique({
        where: { id: req.params.contestId },
        select: { id: true, name: true, scoringRuleVersion: true, matchId: true },
      });
      if (!contest) throw new AppError(404, 'CONTEST_NOT_FOUND', 'Contest not found.');

      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 50);

      const rawEntries = await prisma.contestParticipant.findMany({
        where: { contestId: contest.id },
        include: {
          user: { select: { id: true, name: true } },
          fantasyTeam: { select: { id: true, name: true, captainPlayerId: true, viceCaptainPlayerId: true } },
        },
      });

      const sorted = sortLeaderboardEntries(
        rawEntries.map((row) => ({
          id: row.id,
          userId: row.userId,
          userName: row.user.name,
          fantasyTeamId: row.fantasyTeamId,
          teamName: row.fantasyTeam.name,
          points: Number(row.points),
          joinedAt: row.joinedAt,
        }))
      );

      const total = sorted.length;
      const start = (page - 1) * limit;
      const paged = sorted.slice(start, start + limit);

      sendSuccess(
        res,
        {
          contest,
          tieBreaker: 'Total points descending -> Earlier contest join timestamp -> Participant ID',
          entries: paged,
        },
        { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
      );
    } catch (err) {
      next(err);
    }
  }
);

contestsRouter.get(
  '/:contestId/entries/:entryId/breakdown',
  requireAuth,
  validateRequest({ params: entryBreakdownParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const participant = await prisma.contestParticipant.findUnique({
        where: { id: req.params.entryId },
        include: {
          contest: { select: { id: true, matchId: true, scoringRuleVersion: true } },
          user: { select: { id: true, name: true } },
          fantasyTeam: {
            include: {
              players: { include: { player: true } },
            },
          },
        },
      });

      if (!participant || participant.contestId !== req.params.contestId) {
        throw new AppError(404, 'ENTRY_NOT_FOUND', 'Contest entry not found.');
      }

      const [performances, ruleRow] = await Promise.all([
        prisma.playerPerformance.findMany({ where: { matchId: participant.contest.matchId } }),
        prisma.scoringRuleSet.findUnique({ where: { version: participant.contest.scoringRuleVersion } }),
      ]);

      const rules: ScoringRulesConfig = ruleRow
        ? { ...(ruleRow.rulesJson as unknown as ScoringRulesConfig), version: ruleRow.version }
        : DEFAULT_SCORING_RULES_V1;
      const perfMap = new Map(performances.map((p) => [p.playerId, p]));

      const players = participant.fantasyTeam.players.map((link) => {
        const perf = perfMap.get(link.playerId);
        const basePoints = perf ? calculateBasePoints(perf, rules) : 0;
        const multiplier = resolveMultiplier(
          link.playerId,
          participant.fantasyTeam.captainPlayerId,
          participant.fantasyTeam.viceCaptainPlayerId,
          rules
        );
        return {
          playerId: link.player.id,
          name: link.player.name,
          role: link.player.role,
          realTeamCode: link.player.realTeamCode,
          countryCode: link.player.countryCode,
          imageUrl: link.player.imageUrl,
          isCaptain: link.playerId === participant.fantasyTeam.captainPlayerId,
          isViceCaptain: link.playerId === participant.fantasyTeam.viceCaptainPlayerId,
          basePoints,
          multiplier,
          adjustedPoints: calculateAdjustedPoints(basePoints, multiplier),
        };
      });

      sendSuccess(res, {
        entryId: participant.id,
        teamName: participant.fantasyTeam.name,
        userName: participant.user.name,
        totalPoints: Number(participant.points),
        ruleVersion: rules.version,
        players,
      });
    } catch (err) {
      next(err);
    }
  }
);
