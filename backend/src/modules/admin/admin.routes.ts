import { NextFunction, Request, Response, Router } from 'express';
import { ContestCategory, ContestStatus, MatchStatus, PlayerRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth, requireRole } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import { getImageKitUploadAuth } from '../media/imagekit.service.js';
import { recalculateMatchScores } from '../scoring/scoring.service.js';
import { seedDemoData } from './seed.service.js';

const createMatchSchema = z.object({
  title: z.string().trim().min(3).max(120),
  teamAName: z.string().trim().min(2).max(60),
  teamBName: z.string().trim().min(2).max(60),
  teamACode: z.string().trim().min(2).max(6).toUpperCase(),
  teamBCode: z.string().trim().min(2).max(6).toUpperCase(),
  teamACountryCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
  teamBCountryCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
  venue: z.string().trim().min(2).max(120),
  startsAt: z.coerce.date(),
  status: z.nativeEnum(MatchStatus).default(MatchStatus.UPCOMING),
});

const updateMatchSchema = createMatchSchema.partial();

const addPlayersSchema = z.object({
  players: z.array(
    z.object({
      realTeamCode: z.string().trim().min(2).max(6).toUpperCase(),
      countryCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
      name: z.string().trim().min(2).max(80),
      role: z.nativeEnum(PlayerRole),
      credits: z.number().min(5).max(15),
      isAvailable: z.boolean().default(true),
      imageUrl: z.string().url().optional().nullable(),
    })
  ).min(1),
});

const updatePlayerSchema = z.object({
  realTeamCode: z.string().trim().min(2).max(6).toUpperCase().optional(),
  countryCode: z.string().trim().min(2).max(6).toUpperCase().optional().nullable(),
  name: z.string().trim().min(2).max(80).optional(),
  role: z.nativeEnum(PlayerRole).optional(),
  credits: z.number().min(5).max(15).optional(),
  isAvailable: z.boolean().optional(),
  imageUrl: z.string().url().optional().nullable(),
});

const createContestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.nativeEnum(ContestCategory).default(ContestCategory.MEGA),
  entryPoints: z.number().int().min(0).default(0),
  maxParticipants: z.number().int().min(2).max(10000),
  prizeLabel: z.string().trim().min(2).max(80).default('Virtual Trophy'),
  scoringRuleVersion: z.string().default('v1.0'),
});

const updateContestSchema = z.object({
  status: z.nativeEnum(ContestStatus).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  maxParticipants: z.number().int().min(2).max(10000).optional(),
});

const upsertPerformanceSchema = z.object({
  playerId: z.string().uuid(),
  runs: z.number().int().min(0).default(0),
  balls: z.number().int().min(0).default(0),
  fours: z.number().int().min(0).default(0),
  sixes: z.number().int().min(0).default(0),
  wickets: z.number().int().min(0).default(0),
  catches: z.number().int().min(0).default(0),
  stumpings: z.number().int().min(0).default(0),
  runOuts: z.number().int().min(0).default(0),
  sourceEventId: z.string().trim().min(3).max(120).optional(),
});

const VALID_TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
  UPCOMING: ['UPCOMING', 'LIVE', 'CANCELLED'],
  LIVE: ['LIVE', 'COMPLETED', 'CANCELLED'],
  COMPLETED: ['COMPLETED'],
  CANCELLED: ['CANCELLED'],
};

const idParam = z.object({ id: z.string().uuid() });

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN', 'SUPER_ADMIN'));

adminRouter.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [totalUsers, matchesByStatus, activeContests, recentLogs] = await Promise.all([
      prisma.user.count(),
      prisma.match.groupBy({ by: ['status'], _count: { id: true } }),
      prisma.contest.count({ where: { status: 'OPEN' } }),
      prisma.adminAuditLog.findMany({
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: { adminUser: { select: { name: true, email: true } } },
      }),
    ]);

    sendSuccess(res, { totalUsers, matchesByStatus, activeContests, recentLogs });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/seed', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await seedDemoData({
      adminUserId: req.user!.userId,
      demoPassword: process.env.SEED_DEMO_PASSWORD,
    });
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/matches', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { startsAt: 'asc' },
      include: { _count: { select: { players: true, contests: true } } },
    });
    sendSuccess(res, matches);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches', validateRequest({ body: createMatchSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.create({ data: req.body });
    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'CREATE_MATCH', target: `${match.teamACode} vs ${match.teamBCode}` },
    });
    sendSuccess(res, match, null, 201);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/matches/:id', validateRequest({ params: idParam, body: updateMatchSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.match.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    if (req.body.status && !VALID_TRANSITIONS[existing.status].includes(req.body.status)) {
      throw new AppError(422, 'INVALID_TRANSITION', `Cannot transition match from ${existing.status} to ${req.body.status}.`);
    }

    const updated = await prisma.match.update({ where: { id: existing.id }, data: req.body });
    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'UPDATE_MATCH', target: `${updated.teamACode} vs ${updated.teamBCode} (${updated.status})` },
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches/:id/players', validateRequest({ params: idParam, body: addPlayersSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.id } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const created = await prisma.$transaction(
      req.body.players.map((p: { realTeamCode: string; countryCode?: string; name: string; role: PlayerRole; credits: number; isAvailable: boolean; imageUrl?: string | null }) =>
        prisma.player.create({ data: { ...p, matchId: match.id } })
      )
    );

    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'ADD_PLAYERS', target: `${created.length} players for ${match.teamACode} vs ${match.teamBCode}` },
    });

    sendSuccess(res, created.map((p) => ({ ...p, credits: Number(p.credits) })), null, 201);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/players/:id', validateRequest({ params: idParam, body: updatePlayerSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await prisma.player.update({ where: { id: req.params.id }, data: req.body });
    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'UPDATE_PLAYER', target: `${updated.name} (${updated.role})` },
    });
    sendSuccess(res, { ...updated, credits: Number(updated.credits) });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/contests', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const contests = await prisma.contest.findMany({
      include: { match: { select: { teamACode: true, teamBCode: true, title: true } }, _count: { select: { entries: true } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, contests.map((c) => ({ ...c, joinedCount: c._count.entries })));
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches/:id/contests', validateRequest({ params: idParam, body: createContestSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const match = await prisma.match.findUnique({ where: { id: req.params.id } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');

    const contest = await prisma.contest.create({ data: { ...req.body, matchId: match.id } });
    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'CREATE_CONTEST', target: `${contest.name} (${contest.maxParticipants} max)` },
    });
    sendSuccess(res, contest, null, 201);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/contests/:id', validateRequest({ params: idParam, body: updateContestSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await prisma.contest.update({ where: { id: req.params.id }, data: req.body });
    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'UPDATE_CONTEST', target: `${updated.name} (${updated.status})` },
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/contests/:id/participants', validateRequest({ params: idParam }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await prisma.contestParticipant.findMany({
      where: { contestId: req.params.id },
      orderBy: [{ points: 'desc' }, { joinedAt: 'asc' }],
      include: {
        user: { select: { id: true, name: true, email: true } },
        fantasyTeam: { select: { id: true, name: true } },
      },
    });
    sendSuccess(
      res,
      rows.map((r) => ({
        id: r.id,
        userName: r.user.name,
        userEmail: r.user.email,
        teamName: r.fantasyTeam.name,
        points: Number(r.points),
        rank: r.rank,
        joinedAt: r.joinedAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/matches/:id/performance', validateRequest({ params: idParam }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await prisma.playerPerformance.findMany({
      where: { matchId: req.params.id },
      include: { player: true },
    });
    sendSuccess(res, rows);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches/:id/performance', validateRequest({ params: idParam, body: upsertPerformanceSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const player = await prisma.player.findUnique({ where: { id: req.body.playerId } });
    if (!player || player.matchId !== req.params.id) {
      throw new AppError(422, 'PLAYER_MATCH_MISMATCH', 'Player does not belong to the specified match.');
    }

    const sourceEventId = req.body.sourceEventId ?? `admin-${req.params.id}-${player.id}-${Date.now()}`;
    const perf = await prisma.playerPerformance.upsert({
      where: { matchId_playerId: { matchId: req.params.id, playerId: player.id } },
      update: {
        runs: req.body.runs,
        balls: req.body.balls,
        fours: req.body.fours,
        sixes: req.body.sixes,
        wickets: req.body.wickets,
        catches: req.body.catches,
        stumpings: req.body.stumpings,
        runOuts: req.body.runOuts,
        sourceEventId,
      },
      create: {
        matchId: req.params.id,
        playerId: player.id,
        runs: req.body.runs,
        balls: req.body.balls,
        fours: req.body.fours,
        sixes: req.body.sixes,
        wickets: req.body.wickets,
        catches: req.body.catches,
        stumpings: req.body.stumpings,
        runOuts: req.body.runOuts,
        sourceEventId,
      },
    });

    await prisma.adminAuditLog.create({
      data: { adminUserId: req.user!.userId, action: 'UPSERT_PERFORMANCE', target: `${player.name} (${sourceEventId})` },
    });

    sendSuccess(res, perf);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches/:id/recalculate', validateRequest({ params: idParam }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await recalculateMatchScores(req.params.id, req.user!.userId);
    sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/scoring-rules', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rules = await prisma.scoringRuleSet.findMany({ orderBy: { createdAt: 'desc' } });
    sendSuccess(res, rules);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/media/imagekit-auth', (_req: Request, res: Response, next: NextFunction) => {
  try {
    sendSuccess(res, getImageKitUploadAuth());
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/groups', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const groups = await prisma.fantasyGroup.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        owner: { select: { name: true, email: true } },
        _count: { select: { members: true, contests: true } },
      },
    });
    sendSuccess(res, groups);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await prisma.paymentTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { name: true, email: true } } },
    });
    sendSuccess(res, rows);
  } catch (err) {
    next(err);
  }
});
