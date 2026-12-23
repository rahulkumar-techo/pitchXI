import { NextFunction, Request, Response, Router } from 'express';
import { MatchStatus, PlayerRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';

const listMatchesQuery = z.object({
  status: z.nativeEnum(MatchStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const matchIdParams = z.object({
  matchId: z.string().uuid('Invalid matchId'),
});

const listPlayersQuery = z.object({
  role: z.nativeEnum(PlayerRole).optional(),
});

export const matchesRouter = Router();

matchesRouter.get('/', validateRequest({ query: listMatchesQuery }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as MatchStatus | undefined;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const where = status ? { status } : {};

    const [matches, total] = await Promise.all([
      prisma.match.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { contests: true, players: true } },
        },
      }),
      prisma.match.count({ where }),
    ]);

    sendSuccess(res, matches, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:matchId', validateRequest({ params: matchIdParams }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.matchId },
      include: {
        _count: { select: { players: true, contests: true } },
      },
    });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');
    sendSuccess(res, match);
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:matchId/players', validateRequest({ params: matchIdParams, query: listPlayersQuery }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.matchId }, select: { id: true } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const role = req.query.role as PlayerRole | undefined;
    const players = await prisma.player.findMany({
      where: { matchId: req.params.matchId, ...(role ? { role } : {}) },
      orderBy: [{ credits: 'desc' }, { name: 'asc' }],
    });

    sendSuccess(
      res,
      players.map((p) => ({ ...p, credits: Number(p.credits) }))
    );
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:matchId/contests', requireAuth, validateRequest({ params: matchIdParams }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.matchId }, select: { id: true } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const contests = await prisma.contest.findMany({
      where: { matchId: req.params.matchId, groupId: null },
      orderBy: { entryPoints: 'asc' },
      include: {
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
        myEntries: c.entries,
      }))
    );
  } catch (err) {
    next(err);
  }
});
