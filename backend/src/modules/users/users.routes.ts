import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';

const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

const myTeamsQuerySchema = z.object({
  matchId: z.string().uuid().optional(),
});

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, name: true, email: true, role: true, authProvider: true, avatarUrl: true, virtualPoints: true, createdAt: true },
    });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me', requireAuth, validateRequest({ body: updateMeSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { name: req.body.name },
      select: { id: true, name: true, email: true, role: true, authProvider: true, avatarUrl: true, virtualPoints: true, createdAt: true },
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/me/teams', requireAuth, validateRequest({ query: myTeamsQuerySchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const matchId = typeof req.query.matchId === 'string' ? req.query.matchId : undefined;
    const teams = await prisma.fantasyTeam.findMany({
      where: {
        userId: req.user!.userId,
        ...(matchId ? { matchId } : {}),
      },
      include: {
        match: {
          select: { id: true, title: true, teamACode: true, teamBCode: true, teamACountryCode: true, teamBCountryCode: true, status: true, startsAt: true },
        },
        players: {
          include: {
            player: {
              select: { id: true, name: true, realTeamCode: true, countryCode: true, role: true, credits: true, imageUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = teams.map((team) => ({
      id: team.id,
      matchId: team.matchId,
      name: team.name,
      captainPlayerId: team.captainPlayerId,
      viceCaptainPlayerId: team.viceCaptainPlayerId,
      createdAt: team.createdAt,
      match: team.match,
      players: team.players.map((link) => ({
        ...link.player,
        credits: Number(link.player.credits),
      })),
    }));

    sendSuccess(res, formatted);
  } catch (err) {
    next(err);
  }
});
