import bcrypt from 'bcryptjs';
import { MatchStatus, PlayerRole, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin#PitchXI2026', 10);
  const userPasswordHash = await bcrypt.hash('Demo#PitchXI2026', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@pitchxi.app' },
    update: {},
    create: {
      name: 'PitchXI Admin',
      email: 'admin@pitchxi.app',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      virtualPoints: 5000,
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@pitchxi.app' },
    update: {},
    create: {
      name: 'Rahul Sharma',
      email: 'demo@pitchxi.app',
      passwordHash: userPasswordHash,
      role: 'USER',
      virtualPoints: 1250,
    },
  });

  const rivalUser = await prisma.user.upsert({
    where: { email: 'ananya@pitchxi.app' },
    update: {},
    create: {
      name: 'Ananya Verma',
      email: 'ananya@pitchxi.app',
      passwordHash: userPasswordHash,
      role: 'USER',
      virtualPoints: 1250,
    },
  });

  await prisma.scoringRuleSet.upsert({
    where: { version: 'v1.0' },
    update: {},
    create: {
      version: 'v1.0',
      isActive: true,
      rulesJson: {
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
      },
    },
  });

  const existingMatch = await prisma.match.findFirst({ where: { teamACode: 'IND', teamBCode: 'AUS' } });
  if (existingMatch) {
    console.log('Seed data already exists, skipping fixture creation.');
    return;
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

  const squadM1: { realTeamCode: string; countryCode: string; name: string; role: PlayerRole; credits: number }[] = [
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

  const createdPlayers = await Promise.all(
    squadM1.map((p) => prisma.player.create({ data: { ...p, matchId: m1.id } }))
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

  await prisma.adminAuditLog.create({
    data: {
      adminUserId: admin.id,
      action: 'SEED_DATABASE',
      target: 'Demo Cricket Fixtures & Virtual Contests',
    },
  });

  console.log('Seed completed cleanly.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
