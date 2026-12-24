import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';

const app = createApp();

describe('PitchXI End-to-End API Integration (PostgreSQL)', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('authenticates users, creates team, joins virtual contest, updates performance, and recalculates leaderboard', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');

    const rulesRes = await request(app).get('/api/v1/scoring-rules/active');
    expect(rulesRes.status).toBe(200);
    expect(rulesRes.body.data.version).toBe('v1.0');
    expect(rulesRes.body.data.rules.wicket).toBe(25);

    const providersRes = await request(app).get('/api/v1/auth/providers');
    expect(providersRes.status).toBe(200);
    expect(providersRes.body.data.emailPasswordEnabled).toBe(true);
    expect(providersRes.body.data.googleEnabled).toBe(true);
    expect(providersRes.body.data.hasAdmin).toBe(true);

    // Bootstrapping another admin once one exists must be rejected
    const duplicateSetup = await request(app)
      .post('/api/v1/auth/setup-admin')
      .send({ name: 'Rogue Admin', email: 'rogue@pitchxi.app', password: 'StrongPassword#1' });
    expect(duplicateSetup.status).toBe(409);

    const badGoogle = await request(app)
      .post('/api/v1/auth/google')
      .send({ accessToken: 'invalid-google-token-value-123456' });
    expect(badGoogle.status).toBe(401);

    const demoLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'demo@pitchxi.app', password: 'Demo#PitchXI2026' });
    expect(demoLogin.status).toBe(200);
    const demoToken = demoLogin.body.data.accessToken as string;

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com',
        password: process.env.SEED_ADMIN_PASSWORD || 'admin@123',
      });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    // Seed endpoint requires ADMIN role and runs idempotently
    const forbiddenSeed = await request(app)
      .post('/api/v1/admin/seed')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(forbiddenSeed.status).toBe(403);

    const adminSeed = await request(app)
      .post('/api/v1/admin/seed')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSeed.status).toBe(200);
    expect(typeof adminSeed.body.data.alreadyExists).toBe('boolean');

    const matchesRes = await request(app).get('/api/v1/matches?status=UPCOMING');
    expect(matchesRes.status).toBe(200);
    const matchId = matchesRes.body.data[0].id as string;

    const playersRes = await request(app).get(`/api/v1/matches/${matchId}/players`);
    expect(playersRes.status).toBe(200);
    const players = playersRes.body.data as { id: string; name: string; role: string; credits: number; realTeamCode: string }[];

    // Pick a valid 11-player XI within 100.0 credits (2 WK, 3 BAT, 2 AR, 4 BOWL = 99.5 Cr)
    const byCheapest = [...players].sort((a, b) => a.credits - b.credits);
    const wks = byCheapest.filter((p) => p.role === 'WK').slice(0, 2);
    const bats = byCheapest.filter((p) => p.role === 'BAT').slice(0, 3);
    const ars = byCheapest.filter((p) => p.role === 'AR').slice(0, 2);
    const bowls = byCheapest.filter((p) => p.role === 'BOWL').slice(0, 4);
    const xi = [...wks, ...bats, ...ars, ...bowls];
    expect(xi).toHaveLength(11);

    // Non-admin must be rejected from admin endpoints
    const forbidden = await request(app)
      .post(`/api/v1/admin/matches/${matchId}/recalculate`)
      .set('Authorization', `Bearer ${demoToken}`);
    expect(forbidden.status).toBe(403);

    // Create team via REST API
    const createTeamRes = await request(app)
      .post(`/api/v1/matches/${matchId}/teams`)
      .set('Authorization', `Bearer ${demoToken}`)
      .send({
        name: `Integration XI ${Date.now()}`,
        playerIds: xi.map((p) => p.id),
        captainPlayerId: xi[1].id,
        viceCaptainPlayerId: xi[7].id,
      });
    expect(createTeamRes.status).toBe(201);
    const createdTeamId = createTeamRes.body.data.id as string;

    // Join the FREE contest with the created team
    const contestsRes = await request(app)
      .get(`/api/v1/matches/${matchId}/contests`)
      .set('Authorization', `Bearer ${demoToken}`);
    expect(contestsRes.status).toBe(200);
    const contests = contestsRes.body.data as { id: string; entryPoints: number }[];
    const freeContest = contests.find((c) => c.entryPoints === 0) ?? contests[0];

    const joinRes = await request(app)
      .post(`/api/v1/contests/${freeContest.id}/join`)
      .set('Authorization', `Bearer ${demoToken}`)
      .send({ teamId: createdTeamId });
    expect(joinRes.status).toBe(201);

    // Admin adds performance for captain (xi[1]) and recalculates
    const perfRes = await request(app)
      .post(`/api/v1/admin/matches/${matchId}/performance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        playerId: xi[1].id,
        runs: 50,
        fours: 5,
        sixes: 2,
        wickets: 0,
        catches: 1,
        stumpings: 0,
        runOuts: 0,
        sourceEventId: `e2e-test-${Date.now()}`,
      });
    expect(perfRes.status).toBe(200);

    const recalcRes = await request(app)
      .post(`/api/v1/admin/matches/${matchId}/recalculate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(recalcRes.status).toBe(200);
    expect(recalcRes.body.data.teamsProcessed).toBeGreaterThanOrEqual(1);

    const lbRes = await request(app)
      .get(`/api/v1/contests/${freeContest.id}/leaderboard`)
      .set('Authorization', `Bearer ${demoToken}`);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.data.entries.length).toBeGreaterThanOrEqual(1);
    expect(lbRes.body.data.entries[0].points).toBeGreaterThan(0);

    const entryId = lbRes.body.data.entries[0].id as string;
    const breakdownRes = await request(app)
      .get(`/api/v1/contests/${freeContest.id}/entries/${entryId}/breakdown`)
      .set('Authorization', `Bearer ${demoToken}`);
    expect(breakdownRes.status).toBe(200);
    expect(breakdownRes.body.data.players).toHaveLength(11);

    const allContestsRes = await request(app)
      .get('/api/v1/contests')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(allContestsRes.status).toBe(200);
    expect(allContestsRes.body.data.length).toBeGreaterThan(0);

    const adminParticipantsRes = await request(app)
      .get(`/api/v1/admin/contests/${freeContest.id}/participants`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminParticipantsRes.status).toBe(200);
    expect(adminParticipantsRes.body.data.length).toBeGreaterThanOrEqual(1);

    // ImageKit upload auth (Admin only, folder: /dream11/players/Image)
    const ikAuthRes = await request(app)
      .get('/api/v1/admin/media/imagekit-auth')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ikAuthRes.status).toBe(200);
    expect(ikAuthRes.body.data.folder).toBe('/dream11/players/Image');
    expect(ikAuthRes.body.data.signature).toBeTruthy();

    // Fantasy Groups: create group, join as rival user, create private group contest
    const createGroupRes = await request(app)
      .post('/api/v1/groups')
      .set('Authorization', `Bearer ${demoToken}`)
      .send({ name: `E2E Friends Group ${Date.now()}`, maxMembers: 10 });
    expect(createGroupRes.status).toBe(201);
    const groupId = createGroupRes.body.data.id as string;
    const inviteCode = createGroupRes.body.data.inviteCode as string;

    const rivalLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ananya@pitchxi.app', password: 'Demo#PitchXI2026' });
    const rivalToken = rivalLogin.body.data.accessToken as string;

    const joinGroupRes = await request(app)
      .post('/api/v1/groups/join')
      .set('Authorization', `Bearer ${rivalToken}`)
      .send({ inviteCode });
    expect(joinGroupRes.status).toBe(201);

    const groupContestRes = await request(app)
      .post(`/api/v1/groups/${groupId}/contests`)
      .set('Authorization', `Bearer ${demoToken}`)
      .send({
        matchId,
        name: 'Private Group Duel',
        category: 'H2H',
        entryPoints: 0,
        maxParticipants: 2,
        prizeLabel: 'Group Crown',
      });
    expect(groupContestRes.status).toBe(201);

    // Wallet overview & live Razorpay Test Mode order + reconcile check (when keys configured in .env)
    const walletRes = await request(app)
      .get('/api/v1/payments/wallet')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(walletRes.status).toBe(200);
    expect(typeof walletRes.body.data.balance).toBe('number');

    if (walletRes.body.data.razorpayConfigured) {
      const orderRes = await request(app)
        .post('/api/v1/payments/razorpay/order')
        .set('Authorization', `Bearer ${demoToken}`)
        .send({ amountInr: 100 });
      expect(orderRes.status).toBe(201);
      const rzpOrderId = orderRes.body.data.orderId as string;
      expect(rzpOrderId.startsWith('order_')).toBe(true);
      expect(orderRes.body.data.amountPaise).toBe(10000);

      // Reconcile endpoint queries Razorpay /orders/:id/payments without needing a webhook
      const syncRes = await request(app)
        .post(`/api/v1/payments/razorpay/reconcile/${rzpOrderId}`)
        .set('Authorization', `Bearer ${demoToken}`);
      expect(syncRes.status).toBe(200);
      expect(syncRes.body.data.settled).toBe(false);
      expect(syncRes.body.data.status).toBe('CREATED');

      // Bad signature must be rejected cleanly
      const badVerify = await request(app)
        .post('/api/v1/payments/razorpay/verify')
        .set('Authorization', `Bearer ${demoToken}`)
        .send({
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: 'pay_test_invalid',
          razorpaySignature: '0'.repeat(64),
        });
      expect(badVerify.status).toBe(400);

      await prisma.paymentTransaction.delete({ where: { razorpayOrderId: rzpOrderId } });
    }

    // Clean up test group & team
    await prisma.fantasyGroup.delete({ where: { id: groupId } });
    await prisma.fantasyTeam.delete({ where: { id: createdTeamId } });
  });
});
