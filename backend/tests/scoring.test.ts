import { describe, expect, it } from 'vitest';
import {
  calculateAdjustedPoints,
  calculateBasePoints,
  calculateFantasyTeamPoints,
  DEFAULT_SCORING_RULES_V1,
  sortLeaderboardEntries,
} from '../src/modules/scoring/scoring.calculator.js';

describe('Scoring Engine Calculator', () => {
  it('computes base points accurately from batting and fielding events', () => {
    const pts = calculateBasePoints(
      { runs: 68, fours: 7, sixes: 2, wickets: 0, catches: 1, stumpings: 0, runOuts: 0 },
      DEFAULT_SCORING_RULES_V1
    );
    // 68*1 + 7*1 + 2*2 + 1*8 = 68 + 7 + 4 + 8 = 87
    expect(pts).toBe(87);
  });

  it('computes bowling wickets and dismissal points', () => {
    const pts = calculateBasePoints({
      runs: 4,
      fours: 0,
      sixes: 0,
      wickets: 3,
      catches: 1,
      stumpings: 1,
      runOuts: 1,
    });
    // 4 + 75 + 8 + 12 + 12 = 111
    expect(pts).toBe(111);
  });

  it('applies captain 2.0x and vice-captain 1.5x multipliers cleanly without float drift', () => {
    expect(calculateAdjustedPoints(25, 1.5)).toBe(37.5);
    expect(calculateAdjustedPoints(87, 2.0)).toBe(174);

    const result = calculateFantasyTeamPoints(
      [
        { playerId: 'p1', stats: { runs: 10, fours: 1, sixes: 0, wickets: 0, catches: 0, stumpings: 0, runOuts: 0 } }, // base 11 -> C 22
        { playerId: 'p2', stats: { runs: 5, fours: 0, sixes: 0, wickets: 1, catches: 0, stumpings: 0, runOuts: 0 } },  // base 30 -> VC 45
        { playerId: 'p3', stats: { runs: 3, fours: 0, sixes: 0, wickets: 0, catches: 1, stumpings: 0, runOuts: 0 } },  // base 11 -> 11
      ],
      'p1',
      'p2'
    );

    expect(result.totalPoints).toBe(78);
  });

  it('sorts leaderboard deterministically using points desc, join timestamp asc, then id asc', () => {
    const t1 = new Date('2026-12-23T10:00:00Z');
    const t2 = new Date('2026-12-23T10:05:00Z');

    const ranked = sortLeaderboardEntries([
      { id: 'b', userId: 'u2', userName: 'B', fantasyTeamId: 'ft2', teamName: 'T2', points: 100, joinedAt: t2 },
      { id: 'c', userId: 'u3', userName: 'C', fantasyTeamId: 'ft3', teamName: 'T3', points: 120, joinedAt: t2 },
      { id: 'a', userId: 'u1', userName: 'A', fantasyTeamId: 'ft1', teamName: 'T1', points: 100, joinedAt: t1 },
    ]);

    expect(ranked.map((r) => ({ id: r.id, rank: r.rank }))).toEqual([
      { id: 'c', rank: 1 },
      { id: 'a', rank: 2 },
      { id: 'b', rank: 3 },
    ]);
  });
});
