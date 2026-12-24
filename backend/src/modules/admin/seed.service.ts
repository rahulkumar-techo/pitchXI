import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { MatchStatus, PlayerRole, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { DEFAULT_SCORING_RULES_V1 } from '../scoring/scoring.calculator.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface SeedDemoResult {
  seeded: boolean;
  alreadyExists: boolean;
  matchesCreated: number;
  playersCreated: number;
  contestsCreated: number;
  message: string;
}

const DEMO_SQUAD_IND_AUS: {
  realTeamCode: string;
  countryCode: string;
  name: string;
  role: PlayerRole;
  credits: number;
}[] = [
  { realTeamCode: 'IND', countryCode: 'IN', name: 'R. Sharma', role: 'BAT', credits: 10.0 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'V. Kohli', role: 'BAT', credits: 10.5 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'S. Yadav', role: 'BAT', credits: 9.5 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'R. Pant', role: 'WK', credits: 9.0 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'S. Samson', role: 'WK', credits: 8.5 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'H. Pandya', role: 'AR', credits: 9.5 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'R. Jadeja', role: 'AR', credits: 9.0 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'J. Bumrah', role: 'BOWL', credits: 10.0 },
  { realTeamCode: 'IND', countryCode: 'IN', name: 'A. Singh', role: 'BOWL', credits: 8.5 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'T. Head', role: 'BAT', credits: 9.5 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'M. Marsh', role: 'AR', credits: 9.0 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'J. Inglis', role: 'WK', credits: 8.5 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'G. Maxwell', role: 'AR', credits: 9.5 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'P. Cummins', role: 'BOWL', credits: 9.5 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'M. Starc', role: 'BOWL', credits: 9.0 },
  { realTeamCode: 'AUS', countryCode: 'AU', name: 'A. Zampa', role: 'BOWL', credits: 8.5 },
];

export async function ensureDefaultScoringRules(client: DbClient = prisma): Promise<void> {
  await client.scoringRuleSet.upsert({
    where: { version: DEFAULT_SCORING_RULES_V1.version },
    update: {},
    create: {
      version: DEFAULT_SCORING_RULES_V1.version,
      isActive: true,
      rulesJson: {
        run: DEFAULT_SCORING_RULES_V1.run,
        fourBonus: DEFAULT_SCORING_RULES_V1.fourBonus,
        sixBonus: DEFAULT_SCORING_RULES_V1.sixBonus,
        wicket: DEFAULT_SCORING_RULES_V1.wicket,
        catch: DEFAULT_SCORING_RULES_V1.catch,
        stumping: DEFAULT_SCORING_RULES_V1.stumping,
        runOut: DEFAULT_SCORING_RULES_V1.runOut,
        captainMultiplier: DEFAULT_SCORING_RULES_V1.captainMultiplier,
        viceCaptainMultiplier: DEFAULT_SCORING_RULES_V1.viceCaptainMultiplier,
        otherMultiplier: 1.0,
      },
    },
  });
}

export async function seedDemoData(options?: {
  adminUserId?: string;
  demoPassword?: string;
}): Promise<SeedDemoResult> {
  await ensureDefaultScoringRules(prisma);

  const demoSecret = options?.demoPassword || process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(18).toString('hex');
  const demoPasswordHash = await bcrypt.hash(demoSecret, 10);

  const [demoUser, rivalUser] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'demo@pitchxi.app' },
      update: {},
      create: {
        name: 'Rahul Sharma',
        email: 'demo@pitchxi.app',
        passwordHash: demoPasswordHash,
        role: 'USER',
        virtualPoints: 1250,
      },
    }),
    prisma.user.upsert({
      where: { email: 'ananya@pitchxi.app' },
      update: {},
      create: {
        name: 'Ananya Verma',
        email: 'ananya@pitchxi.app',
        passwordHash: demoPasswordHash,
        role: 'USER',
        virtualPoints: 1250,
      },
    }),
  ]);

  const existingMatch = await prisma.match.findFirst({ where: { teamACode: 'IND', teamBCode: 'AUS' } });
  if (existingMatch) {
    return {
      seeded: false,
      alreadyExists: true,
      matchesCreated: 0,
      playersCreated: 0,
      contestsCreated: 0,
      message: 'Demo fixtures already exist; skipped duplicate creation.',
    };
  }

  const now = Date.now();
  const m1 = await prisma.match.create({
    data: {
      title: '1st T20I · Border-Gavaskar T20 Series',
      teamAName: 'India',
      teamBName: 'Australia',
      teamACode: 'IND',
      teamBCode: 'AUS',
      teamACountryCode: 'IN',
      teamBCountryCode: 'AU',
      venue: 'Wankhede Stadium, Mumbai',
      startsAt: new Date(now + 2 * 60 * 60 * 1000),
      status: MatchStatus.UPCOMING,
    },
  });

  await prisma.match.createMany({
    data: [
      {
        title: 'Match 14 · Premier T20 League',
        teamAName: 'Mumbai Challengers',
        teamBName: 'Chennai Kings',
        teamACode: 'MI',
        teamBCode: 'CSK',
        teamACountryCode: 'IN',
        teamBCountryCode: 'IN',
        venue: 'M. A. Chidambaram Stadium, Chennai',
        startsAt: new Date(now - 45 * 60 * 1000),
        status: MatchStatus.LIVE,
      },
      {
        title: '3rd ODI · Champions Bilateral',
        teamAName: 'England',
        teamBName: 'South Africa',
        teamACode: 'ENG',
        teamBCode: 'SA',
        teamACountryCode: 'GB',
        teamBCountryCode: 'ZA',
        venue: "Lord's Cricket Ground, London",
        startsAt: new Date(now - 24 * 60 * 60 * 1000),
        status: MatchStatus.COMPLETED,
      },
    ],
  });

  const createdPlayers = await Promise.all(
    DEMO_SQUAD_IND_AUS.map((p) => prisma.player.create({ data: { ...p, matchId: m1.id } }))
  );

  const c1 = await prisma.contest.create({
    data: {
      matchId: m1.id,
      name: 'Grand Virtual Arena',
      category: 'MEGA',
      entryPoints: 50,
      maxParticipants: 100,
      prizeLabel: '2,500 VP Virtual Trophy',
      scoringRuleVersion: 'v1.0',
    },
  });

  await prisma.contest.create({
    data: {
      matchId: m1.id,
      name: 'Practice Friendly XI',
      category: 'FREE',
      entryPoints: 0,
      maxParticipants: 50,
      prizeLabel: 'Practice Badge + 100 VP',
      scoringRuleVersion: 'v1.0',
    },
  });

  const demoXiIds = [0, 1, 2, 3, 5, 7, 8, 9, 12, 13, 15].map((idx) => createdPlayers[idx].id);
  const demoTeam = await prisma.fantasyTeam.create({
    data: {
      userId: demoUser.id,
      matchId: m1.id,
      name: 'Power Strikers XI',
      captainPlayerId: demoXiIds[1],
      viceCaptainPlayerId: demoXiIds[5],
      players: { create: demoXiIds.map((playerId) => ({ playerId })) },
    },
  });

  const rivalXiIds = [0, 1, 2, 5, 6, 7, 9, 11, 12, 13, 14].map((idx) => createdPlayers[idx].id);
  const rivalTeam = await prisma.fantasyTeam.create({
    data: {
      userId: rivalUser.id,
      matchId: m1.id,
      name: 'Super Kings XI',
      captainPlayerId: rivalXiIds[6],
      viceCaptainPlayerId: rivalXiIds[3],
      players: { create: rivalXiIds.map((playerId) => ({ playerId })) },
    },
  });

  await prisma.contestParticipant.createMany({
    data: [
      { contestId: c1.id, userId: demoUser.id, fantasyTeamId: demoTeam.id, points: 0 },
      { contestId: c1.id, userId: rivalUser.id, fantasyTeamId: rivalTeam.id, points: 0 },
    ],
  });

  if (options?.adminUserId) {
    await prisma.adminAuditLog.create({
      data: {
        adminUserId: options.adminUserId,
        action: 'SEED_DATABASE',
        target: 'Demo Cricket Fixtures & Virtual Contests',
      },
    });
  }

  return {
    seeded: true,
    alreadyExists: false,
    matchesCreated: 3,
    playersCreated: createdPlayers.length,
    contestsCreated: 2,
    message: `Seeded 3 matches, ${createdPlayers.length} players, and 2 virtual contests.`,
  };
}
