import { describe, expect, it } from 'vitest';
import { ValidatablePlayer, validateTeamComposition } from '../src/modules/teams/teams.validator.js';

const matchId = 'match-1';

const samplePlayers: ValidatablePlayer[] = [
  { id: 'wk1', matchId, realTeamCode: 'IND', role: 'WK', credits: 9.0, isAvailable: true },
  { id: 'bat1', matchId, realTeamCode: 'IND', role: 'BAT', credits: 10.5, isAvailable: true },
  { id: 'bat2', matchId, realTeamCode: 'IND', role: 'BAT', credits: 9.5, isAvailable: true },
  { id: 'bat3', matchId, realTeamCode: 'AUS', role: 'BAT', credits: 9.5, isAvailable: true },
  { id: 'bat4', matchId, realTeamCode: 'AUS', role: 'BAT', credits: 9.0, isAvailable: true },
  { id: 'ar1', matchId, realTeamCode: 'IND', role: 'AR', credits: 9.5, isAvailable: true },
  { id: 'ar2', matchId, realTeamCode: 'AUS', role: 'AR', credits: 9.0, isAvailable: true },
  { id: 'bowl1', matchId, realTeamCode: 'IND', role: 'BOWL', credits: 10.0, isAvailable: true },
  { id: 'bowl2', matchId, realTeamCode: 'IND', role: 'BOWL', credits: 8.5, isAvailable: true },
  { id: 'bowl3', matchId, realTeamCode: 'AUS', role: 'BOWL', credits: 8.5, isAvailable: true },
  { id: 'bowl4', matchId, realTeamCode: 'AUS', role: 'BOWL', credits: 7.0, isAvailable: true }, // total = 100.0
  { id: 'exp1', matchId, realTeamCode: 'IND', role: 'BAT', credits: 12.0, isAvailable: true },
  { id: 'ind8', matchId, realTeamCode: 'IND', role: 'BOWL', credits: 8.0, isAvailable: true },
];

describe('Fantasy Team Composition Validator', () => {
  const validXI = ['wk1', 'bat1', 'bat2', 'bat3', 'bat4', 'ar1', 'ar2', 'bowl1', 'bowl2', 'bowl3', 'bowl4'];

  it('accepts a valid 11-player team within 100.0 credits and role limits', () => {
    const issues = validateTeamComposition({
      matchId,
      playerIds: validXI,
      captainPlayerId: 'bat1',
      viceCaptainPlayerId: 'bowl1',
      players: samplePlayers,
    });
    expect(issues).toEqual([]);
  });

  it('rejects duplicate captain and vice-captain', () => {
    const issues = validateTeamComposition({
      matchId,
      playerIds: validXI,
      captainPlayerId: 'bat1',
      viceCaptainPlayerId: 'bat1',
      players: samplePlayers,
    });
    expect(issues.some((i) => i.field === 'viceCaptainPlayerId')).toBe(true);
  });

  it('rejects teams exceeding 100.0 credit cap', () => {
    const overBudget = validXI.map((id) => (id === 'bat2' ? 'exp1' : id));
    const issues = validateTeamComposition({
      matchId,
      playerIds: overBudget,
      captainPlayerId: 'bat1',
      viceCaptainPlayerId: 'bowl1',
      players: samplePlayers,
    });
    expect(issues.some((i) => i.field === 'credits')).toBe(true);
  });

  it('rejects selecting more than 7 players from one real-world team', () => {
    // Replace AUS bowl4 with IND ind8 -> IND has 7? Wait: validXI has 6 IND + 5 AUS. Swap 2 AUS for IND -> 8 IND.
    const eightInd = ['wk1', 'bat1', 'bat2', 'ar1', 'bowl1', 'bowl2', 'exp1', 'ind8', 'bat3', 'ar2', 'bowl3'];
    const issues = validateTeamComposition({
      matchId,
      playerIds: eightInd,
      captainPlayerId: 'bat1',
      viceCaptainPlayerId: 'bowl1',
      players: samplePlayers,
    });
    expect(issues.some((i) => i.field === 'realTeamCode')).toBe(true);
  });
});
