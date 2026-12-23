import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { validateTeamComposition } from './teams.validator.js';

interface SaveTeamPayload {
  name: string;
  playerIds: string[];
  captainPlayerId: string;
  viceCaptainPlayerId: string;
}

export async function createFantasyTeam(userId: string, matchId: string, payload: SaveTeamPayload) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found.');
    }
    if (match.status !== 'UPCOMING') {
      throw new AppError(409, 'MATCH_LOCKED', 'Teams cannot be created after a match starts.');
    }

    const dbPlayers = await tx.player.findMany({
      where: { matchId, id: { in: payload.playerIds } },
    });

    const issues = validateTeamComposition({
      matchId,
      playerIds: payload.playerIds,
      captainPlayerId: payload.captainPlayerId,
      viceCaptainPlayerId: payload.viceCaptainPlayerId,
      players: dbPlayers.map((p) => ({
        id: p.id,
        matchId: p.matchId,
        realTeamCode: p.realTeamCode,
        role: p.role,
        credits: Number(p.credits),
        isAvailable: p.isAvailable,
      })),
    });

    if (issues.length > 0) {
      throw new AppError(422, 'INVALID_TEAM', issues[0].message, issues);
    }

    const created = await tx.fantasyTeam.create({
      data: {
        userId,
        matchId,
        name: payload.name,
        captainPlayerId: payload.captainPlayerId,
        viceCaptainPlayerId: payload.viceCaptainPlayerId,
        players: {
          create: payload.playerIds.map((playerId) => ({ playerId })),
        },
      },
      include: {
        players: { include: { player: true } },
      },
    });

    return formatTeam(created);
  });
}

export async function getFantasyTeamById(userId: string, teamId: string) {
  const team = await prisma.fantasyTeam.findUnique({
    where: { id: teamId },
    include: {
      match: true,
      players: { include: { player: true } },
    },
  });

  if (!team) throw new AppError(404, 'TEAM_NOT_FOUND', 'Fantasy team not found.');
  if (team.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this team.');

  return formatTeam(team);
}

export async function updateFantasyTeam(userId: string, teamId: string, payload: Partial<SaveTeamPayload>) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.fantasyTeam.findUnique({
      where: { id: teamId },
      include: { match: true, players: true },
    });
    if (!existing) throw new AppError(404, 'TEAM_NOT_FOUND', 'Fantasy team not found.');
    if (existing.userId !== userId) throw new AppError(403, 'FORBIDDEN', 'Cannot edit another user team.');
    if (existing.match.status !== 'UPCOMING') {
      throw new AppError(409, 'MATCH_LOCKED', 'Team is locked because match is no longer upcoming.');
    }

    const nextName = payload.name ?? existing.name;
    const nextPlayerIds = payload.playerIds ?? existing.players.map((p) => p.playerId);
    const nextCaptainId = payload.captainPlayerId ?? existing.captainPlayerId;
    const nextViceCaptainId = payload.viceCaptainPlayerId ?? existing.viceCaptainPlayerId;

    const dbPlayers = await tx.player.findMany({
      where: { matchId: existing.matchId, id: { in: nextPlayerIds } },
    });

    const issues = validateTeamComposition({
      matchId: existing.matchId,
      playerIds: nextPlayerIds,
      captainPlayerId: nextCaptainId,
      viceCaptainPlayerId: nextViceCaptainId,
      players: dbPlayers.map((p) => ({
        id: p.id,
        matchId: p.matchId,
        realTeamCode: p.realTeamCode,
        role: p.role,
        credits: Number(p.credits),
        isAvailable: p.isAvailable,
      })),
    });

    if (issues.length > 0) {
      throw new AppError(422, 'INVALID_TEAM', issues[0].message, issues);
    }

    if (payload.playerIds) {
      await tx.fantasyTeamPlayer.deleteMany({ where: { fantasyTeamId: teamId } });
      await tx.fantasyTeamPlayer.createMany({
        data: nextPlayerIds.map((playerId) => ({ fantasyTeamId: teamId, playerId })),
      });
    }

    const updated = await tx.fantasyTeam.update({
      where: { id: teamId },
      data: {
        name: nextName,
        captainPlayerId: nextCaptainId,
        viceCaptainPlayerId: nextViceCaptainId,
      },
      include: { players: { include: { player: true } }, match: true },
    });

    return formatTeam(updated);
  });
}

function formatTeam(team: {
  id: string;
  userId: string;
  matchId: string;
  name: string;
  captainPlayerId: string;
  viceCaptainPlayerId: string;
  createdAt: Date;
  updatedAt: Date;
  match?: unknown;
  players: { player: { id: string; matchId: string; realTeamCode: string; countryCode: string | null; name: string; role: string; credits: unknown; isAvailable: boolean; imageUrl: string | null } }[];
}) {
  return {
    id: team.id,
    userId: team.userId,
    matchId: team.matchId,
    name: team.name,
    captainPlayerId: team.captainPlayerId,
    viceCaptainPlayerId: team.viceCaptainPlayerId,
    createdAt: team.createdAt,
    updatedAt: team.updatedAt,
    ...(team.match ? { match: team.match } : {}),
    players: team.players.map((link) => ({
      ...link.player,
      credits: Number(link.player.credits),
    })),
  };
}
