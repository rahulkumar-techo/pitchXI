import crypto from 'node:crypto';
import { NextFunction, Request, Response, Router } from 'express';
import { ContestCategory } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';

const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(60),
  description: z.string().trim().max(200).optional(),
  maxMembers: z.number().int().min(2).max(200).default(50),
});

const joinGroupSchema = z.object({
  inviteCode: z.string().trim().min(4).max(16).toUpperCase(),
});

const createGroupContestSchema = z.object({
  matchId: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  category: z.nativeEnum(ContestCategory).default(ContestCategory.MEGA),
  entryPoints: z.number().int().min(0).default(0),
  maxParticipants: z.number().int().min(2).max(200).default(20),
  prizeLabel: z.string().trim().min(2).max(80),
});

const groupIdParam = z.object({ groupId: z.string().uuid() });

function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export const groupsRouter = Router();
groupsRouter.use(requireAuth);

groupsRouter.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberships = await prisma.fantasyGroupMember.findMany({
      where: { userId: req.user!.userId },
      orderBy: { joinedAt: 'desc' },
      include: {
        group: {
          include: {
            owner: { select: { id: true, name: true } },
            _count: { select: { members: true, contests: true } },
          },
        },
      },
    });

    sendSuccess(
      res,
      memberships.map((m) => ({
        id: m.group.id,
        name: m.group.name,
        description: m.group.description,
        inviteCode: m.group.inviteCode,
        maxMembers: m.group.maxMembers,
        memberCount: m.group._count.members,
        contestCount: m.group._count.contests,
        myRole: m.role,
        ownerName: m.group.owner.name,
        createdAt: m.group.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/', validateRequest({ body: createGroupSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const inviteCode = generateInviteCode();

    const created = await prisma.$transaction(async (tx) => {
      const group = await tx.fantasyGroup.create({
        data: {
          name: req.body.name,
          description: req.body.description,
          inviteCode,
          ownerUserId: userId,
          maxMembers: req.body.maxMembers,
          isPrivate: true,
        },
      });

      await tx.fantasyGroupMember.create({
        data: { groupId: group.id, userId, role: 'OWNER' },
      });

      return group;
    });

    sendSuccess(res, created, null, 201);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/join', validateRequest({ body: joinGroupSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { inviteCode } = req.body;

    const membership = await prisma.$transaction(async (tx) => {
      const group = await tx.fantasyGroup.findUnique({
        where: { inviteCode },
        include: { _count: { select: { members: true } } },
      });
      if (!group) {
        throw new AppError(404, 'GROUP_NOT_FOUND', 'No fantasy group matches that invite code.');
      }

      await tx.$queryRaw`SELECT id FROM "FantasyGroup" WHERE id = ${group.id} FOR UPDATE`;

      const existing = await tx.fantasyGroupMember.findUnique({
        where: { groupId_userId: { groupId: group.id, userId } },
      });
      if (existing) {
        throw new AppError(409, 'ALREADY_MEMBER', 'You are already a member of this group.');
      }
      if (group._count.members >= group.maxMembers) {
        throw new AppError(409, 'GROUP_FULL', 'This fantasy group has reached maximum capacity.');
      }

      return tx.fantasyGroupMember.create({
        data: { groupId: group.id, userId, role: 'MEMBER' },
        include: { group: true },
      });
    });

    sendSuccess(res, membership.group, null, 201);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get('/:groupId', validateRequest({ params: groupIdParam }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const membership = await prisma.fantasyGroupMember.findUnique({
      where: { groupId_userId: { groupId: req.params.groupId, userId: req.user!.userId } },
    });
    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'You must be a member to view this group.');
    }

    const group = await prisma.fantasyGroup.findUnique({
      where: { id: req.params.groupId },
      include: {
        members: {
          orderBy: { joinedAt: 'asc' },
          include: { user: { select: { id: true, name: true } } },
        },
        contests: {
          orderBy: { createdAt: 'desc' },
          include: {
            match: { select: { id: true, title: true, teamACode: true, teamBCode: true, status: true, startsAt: true } },
            _count: { select: { entries: true } },
            entries: { where: { userId: req.user!.userId }, select: { id: true, fantasyTeamId: true } },
          },
        },
      },
    });
    if (!group) throw new AppError(404, 'GROUP_NOT_FOUND', 'Group not found.');

    sendSuccess(res, {
      id: group.id,
      name: group.name,
      description: group.description,
      inviteCode: group.inviteCode,
      maxMembers: group.maxMembers,
      myRole: membership.role,
      members: group.members.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
      contests: group.contests.map((c) => ({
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
      })),
    });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post(
  '/:groupId/contests',
  validateRequest({ params: groupIdParam, body: createGroupContestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const membership = await prisma.fantasyGroupMember.findUnique({
        where: { groupId_userId: { groupId: req.params.groupId, userId: req.user!.userId } },
      });
      if (!membership) {
        throw new AppError(403, 'FORBIDDEN', 'Only group members can create group contests.');
      }

      const match = await prisma.match.findUnique({ where: { id: req.body.matchId } });
      if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');
      if (match.status !== 'UPCOMING') {
        throw new AppError(409, 'MATCH_LOCKED', 'Group contests can only be created for upcoming matches.');
      }

      const activeRule = await prisma.scoringRuleSet.findFirst({ where: { isActive: true } });
      const contest = await prisma.contest.create({
        data: {
          matchId: match.id,
          groupId: req.params.groupId,
          name: req.body.name,
          category: req.body.category,
          entryPoints: req.body.entryPoints,
          maxParticipants: req.body.maxParticipants,
          prizeLabel: req.body.prizeLabel,
          scoringRuleVersion: activeRule?.version ?? 'v1.0',
        },
      });

      sendSuccess(res, contest, null, 201);
    } catch (err) {
      next(err);
    }
  }
);
