import { PlayerRole } from '@prisma/client';

export interface ValidatablePlayer {
  id: string;
  matchId: string;
  realTeamCode: string;
  role: PlayerRole;
  credits: number;
  isAvailable: boolean;
}

export interface TeamCompositionInput {
  matchId: string;
  playerIds: string[];
  captainPlayerId: string;
  viceCaptainPlayerId: string;
  players: ValidatablePlayer[];
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export const TEAM_RULES = {
  requiredSize: 11,
  maxCreditTenths: 1000, // 100.0 credits scaled by 10 to avoid float rounding errors
  maxPerRealTeam: 7,
  roleLimits: {
    WK: { min: 1, max: 4 },
    BAT: { min: 3, max: 6 },
    AR: { min: 1, max: 4 },
    BOWL: { min: 3, max: 6 },
  } as Record<PlayerRole, { min: number; max: number }>,
};

export function validateTeamComposition(input: TeamCompositionInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const uniqueIds = new Set(input.playerIds);

  if (uniqueIds.size !== input.playerIds.length) {
    issues.push({ field: 'playerIds', message: 'Duplicate players are not allowed in a team.' });
  }
  if (uniqueIds.size !== TEAM_RULES.requiredSize) {
    issues.push({ field: 'playerIds', message: `Team must contain exactly ${TEAM_RULES.requiredSize} players.` });
  }

  const playerMap = new Map(input.players.map((p) => [p.id, p]));
  const selected: ValidatablePlayer[] = [];
  for (const id of uniqueIds) {
    const player = playerMap.get(id);
    if (!player || player.matchId !== input.matchId) {
      issues.push({ field: 'playerIds', message: `Player ${id} does not belong to this match.` });
      continue;
    }
    if (!player.isAvailable) {
      issues.push({ field: 'playerIds', message: `Player ${id} is currently unavailable.` });
    }
    selected.push(player);
  }

  if (selected.length !== TEAM_RULES.requiredSize) {
    return issues;
  }

  const creditTenths = selected.reduce((sum, p) => sum + Math.round(p.credits * 10), 0);
  if (creditTenths > TEAM_RULES.maxCreditTenths) {
    issues.push({
      field: 'credits',
      message: `Total credits (${(creditTenths / 10).toFixed(1)}) exceed cap of 100.0.`,
    });
  }

  const roleCounts: Record<PlayerRole, number> = { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
  const teamCounts = new Map<string, number>();

  for (const player of selected) {
    roleCounts[player.role] += 1;
    teamCounts.set(player.realTeamCode, (teamCounts.get(player.realTeamCode) ?? 0) + 1);
  }

  for (const [role, limits] of Object.entries(TEAM_RULES.roleLimits) as [PlayerRole, { min: number; max: number }][]) {
    const count = roleCounts[role];
    if (count < limits.min || count > limits.max) {
      issues.push({
        field: 'roles',
        message: `${role} count (${count}) must be between ${limits.min} and ${limits.max}.`,
      });
    }
  }

  for (const [teamCode, count] of teamCounts.entries()) {
    if (count > TEAM_RULES.maxPerRealTeam) {
      issues.push({
        field: 'realTeamCode',
        message: `At most ${TEAM_RULES.maxPerRealTeam} players may be selected from ${teamCode}.`,
      });
    }
  }

  if (!uniqueIds.has(input.captainPlayerId)) {
    issues.push({ field: 'captainPlayerId', message: 'Captain must be one of the 11 selected players.' });
  }
  if (!uniqueIds.has(input.viceCaptainPlayerId)) {
    issues.push({ field: 'viceCaptainPlayerId', message: 'Vice-captain must be one of the 11 selected players.' });
  }
  if (input.captainPlayerId === input.viceCaptainPlayerId) {
    issues.push({ field: 'viceCaptainPlayerId', message: 'Captain and vice-captain must be different players.' });
  }

  return issues;
}
