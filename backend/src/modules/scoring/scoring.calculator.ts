export interface ScoringRulesConfig {
  version: string;
  run: number;
  fourBonus: number;
  sixBonus: number;
  wicket: number;
  catch: number;
  stumping: number;
  runOut: number;
  captainMultiplier: number;
  viceCaptainMultiplier: number;
  otherMultiplier: number;
}

export const DEFAULT_SCORING_RULES_V1: ScoringRulesConfig = {
  version: 'v1.0',
  run: 1,
  fourBonus: 1,
  sixBonus: 2,
  wicket: 25,
  catch: 8,
  stumping: 12,
  runOut: 12,
  captainMultiplier: 2.0,
  viceCaptainMultiplier: 1.5,
  otherMultiplier: 1.0,
};

export interface PlayerPerformanceStats {
  runs: number;
  fours: number;
  sixes: number;
  wickets: number;
  catches: number;
  stumpings: number;
  runOuts: number;
}

export function calculateBasePoints(stats: PlayerPerformanceStats, rules: ScoringRulesConfig = DEFAULT_SCORING_RULES_V1): number {
  return (
    stats.runs * rules.run +
    stats.fours * rules.fourBonus +
    stats.sixes * rules.sixBonus +
    stats.wickets * rules.wicket +
    stats.catches * rules.catch +
    stats.stumpings * rules.stumping +
    stats.runOuts * rules.runOut
  );
}

export function resolveMultiplier(
  playerId: string,
  captainPlayerId: string,
  viceCaptainPlayerId: string,
  rules: ScoringRulesConfig = DEFAULT_SCORING_RULES_V1
): number {
  if (playerId === captainPlayerId) return rules.captainMultiplier;
  if (playerId === viceCaptainPlayerId) return rules.viceCaptainMultiplier;
  return rules.otherMultiplier;
}

// Scale by 100 internally so 1.5x multipliers never introduce floating-point inaccuracies
export function calculateAdjustedPoints(basePoints: number, multiplier: number): number {
  const scaledBase = Math.round(basePoints * 10);
  const scaledMult = Math.round(multiplier * 10);
  return (scaledBase * scaledMult) / 100;
}

export function calculateFantasyTeamPoints(
  players: { playerId: string; stats: PlayerPerformanceStats }[],
  captainPlayerId: string,
  viceCaptainPlayerId: string,
  rules: ScoringRulesConfig = DEFAULT_SCORING_RULES_V1
): { totalPoints: number; ledger: { playerId: string; basePoints: number; multiplier: number; totalPoints: number }[] } {
  let scaledTeamTotal = 0;
  const ledger = players.map(({ playerId, stats }) => {
    const basePoints = calculateBasePoints(stats, rules);
    const multiplier = resolveMultiplier(playerId, captainPlayerId, viceCaptainPlayerId, rules);
    const adjusted = calculateAdjustedPoints(basePoints, multiplier);
    scaledTeamTotal += Math.round(adjusted * 10);
    return { playerId, basePoints, multiplier, totalPoints: adjusted };
  });

  return { totalPoints: scaledTeamTotal / 10, ledger };
}

export interface RankableLeaderboardEntry {
  id: string;
  userId: string;
  userName: string;
  fantasyTeamId: string;
  teamName: string;
  points: number;
  joinedAt: Date;
}

export function sortLeaderboardEntries(entries: RankableLeaderboardEntry[]): (RankableLeaderboardEntry & { rank: number })[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const timeDiff = a.joinedAt.getTime() - b.joinedAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
  return sorted.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}
