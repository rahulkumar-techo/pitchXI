import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { MatchStatus, PlayerRole, Prisma, PrismaClient, UserRole } from '@prisma/client';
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

export interface StartupSeedResult {
  seeded: boolean;
  reason: 'seeded' | 'already_seeded' | 'database_not_empty';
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

/** Ensure an admin account exists; reuse an existing admin when auto-seeding on startup. */
export async function ensureSeedAdmin(options?: {
  email?: string;
  password?: string;
  reuseExistingAdmin?: boolean;
  client?: DbClient;
}): Promise<{ id: string; email: string }> {
  const db = options?.client ?? prisma;
  if (options?.reuseExistingAdmin) {
    const existingAdmin = await db.user.findFirst({
      where: { role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] } },
      select: { id: true, email: true },
    });
    if (existingAdmin) {
      return existingAdmin;
    }
  }

  const adminEmail = (options?.email || process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com').trim().toLowerCase();
  const adminPassword = options?.password || process.env.SEED_ADMIN_PASSWORD || 'admin@123';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

  return db.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'PitchXI Admin',
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      virtualPoints: 5000,
    },
    select: { id: true, email: true },
  });
}

export async function seedDemoData(options?: {
  adminUserId?: string;
  demoPassword?: string;
  client?: DbClient;
}): Promise<SeedDemoResult> {
  const db = options?.client ?? prisma;
  await ensureDefaultScoringRules(db);

  const demoSecret = options?.demoPassword || process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(18).toString('hex');
  const demoPasswordHash = await bcrypt.hash(demoSecret, 10);

  const [demoUser, rivalUser] = await Promise.all([
    db.user.upsert({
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
    db.user.upsert({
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

  const existingMatch = await db.match.findFirst({ where: { teamACode: 'IND', teamBCode: 'AUS' } });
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
  const m1 = await db.match.create({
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

  await db.match.createMany({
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
    DEMO_SQUAD_IND_AUS.map((p) => db.player.create({ data: { ...p, matchId: m1.id } }))
  );

  const c1 = await db.contest.create({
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

  await db.contest.create({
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
  const demoTeam = await db.fantasyTeam.create({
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
  const rivalTeam = await db.fantasyTeam.create({
    data: {
      userId: rivalUser.id,
      matchId: m1.id,
      name: 'Super Kings XI',
      captainPlayerId: rivalXiIds[6],
      viceCaptainPlayerId: rivalXiIds[3],
      players: { create: rivalXiIds.map((playerId) => ({ playerId })) },
    },
  });

  await db.contestParticipant.createMany({
    data: [
      { contestId: c1.id, userId: demoUser.id, fantasyTeamId: demoTeam.id, points: 0 },
      { contestId: c1.id, userId: rivalUser.id, fantasyTeamId: rivalTeam.id, points: 0 },
    ],
  });

  if (options?.adminUserId) {
    await db.adminAuditLog.create({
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

async function getStartupSeedSkipReason(
  client: DbClient
): Promise<'already_seeded' | 'database_not_empty' | null> {
  const [seedLog, matchCount, contestCount] = await Promise.all([
    client.adminAuditLog.findFirst({
      where: { action: 'SEED_DATABASE' },
      select: { id: true },
    }),
    client.match.count(),
    client.contest.count(),
  ]);

  // Checking both the audit marker and fixture tables prevents re-seeding even if demo rows are deleted later.
  if (seedLog) return 'already_seeded';
  if (matchCount > 0 || contestCount > 0) return 'database_not_empty';
  return null;
}

/**
 * Seeds initial demo data automatically on server startup only when the database
 * has never been seeded and contains no matches or contests.
 */
export async function ensureDatabaseSeededOnce(rootClient: PrismaClient = prisma): Promise<StartupSeedResult> {
  const skipReason = await getStartupSeedSkipReason(rootClient);
  if (skipReason) {
    return {
      seeded: false,
      reason: skipReason,
      message: 'Database already seeded or populated; skipped startup auto-seed.',
    };
  }

  return rootClient.$transaction(
    async (tx) => {
      // Serialize concurrent cold-start instances; $executeRaw avoids Prisma deserializing PostgreSQL void.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(7482026)`;

      const lockedSkipReason = await getStartupSeedSkipReason(tx);
      if (lockedSkipReason) {
        return {
          seeded: false,
          reason: lockedSkipReason,
          message: 'Database already seeded or populated; skipped startup auto-seed.',
        };
      }

      const admin = await ensureSeedAdmin({
        client: tx,
        reuseExistingAdmin: true,
      });

      const result = await seedDemoData({
        adminUserId: admin.id,
        demoPassword: process.env.SEED_DEMO_PASSWORD,
        client: tx,
      });

      return {
        seeded: result.seeded,
        reason: result.seeded ? 'seeded' : 'already_seeded',
        message: result.message,
      };
    },
    { maxWait: 10000, timeout: 30000 }
  );
}
