import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { ensureDatabaseSeededOnce, ensureSeedAdmin } from '../src/modules/admin/seed.service.js';

function createMockRootClient(options: {
  hasSeedLog: boolean;
  matchCount: number;
  contestCount: number;
}) {
  const txFn = vi.fn();
  const rootClient = {
    adminAuditLog: {
      findFirst: vi.fn().mockResolvedValue(options.hasSeedLog ? { id: 'log-1' } : null),
    },
    match: {
      count: vi.fn().mockResolvedValue(options.matchCount),
    },
    contest: {
      count: vi.fn().mockResolvedValue(options.contestCount),
    },
    $transaction: txFn,
  };
  return { rootClient: rootClient as unknown as PrismaClient, txFn };
}

describe('ensureDatabaseSeededOnce', () => {
  it('skips auto-seeding when a SEED_DATABASE audit log already exists', async () => {
    const { rootClient, txFn } = createMockRootClient({
      hasSeedLog: true,
      matchCount: 0,
      contestCount: 0,
    });

    const result = await ensureDatabaseSeededOnce(rootClient);

    expect(result.seeded).toBe(false);
    expect(result.reason).toBe('already_seeded');
    expect(txFn).not.toHaveBeenCalled();
  });

  it('skips auto-seeding when matches or contests already exist', async () => {
    const { rootClient, txFn } = createMockRootClient({
      hasSeedLog: false,
      matchCount: 2,
      contestCount: 0,
    });

    const result = await ensureDatabaseSeededOnce(rootClient);

    expect(result.seeded).toBe(false);
    expect(result.reason).toBe('database_not_empty');
    expect(txFn).not.toHaveBeenCalled();
  });

  it('re-checks under transaction lock before inserting any seed records', async () => {
    const txClient = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      adminAuditLog: {
        findFirst: vi.fn().mockResolvedValue({ id: 'log-race' }),
      },
      match: { count: vi.fn().mockResolvedValue(0) },
      contest: { count: vi.fn().mockResolvedValue(0) },
    };
    const rootClient = {
      adminAuditLog: { findFirst: vi.fn().mockResolvedValue(null) },
      match: { count: vi.fn().mockResolvedValue(0) },
      contest: { count: vi.fn().mockResolvedValue(0) },
      $transaction: vi.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    } as unknown as PrismaClient;

    const result = await ensureDatabaseSeededOnce(rootClient);

    expect(txClient.$executeRaw).toHaveBeenCalledTimes(1);
    expect(result.seeded).toBe(false);
    expect(result.reason).toBe('already_seeded');
  });

  it('seeds once using the existing admin when database is empty and unseeded', async () => {
    let playerCounter = 0;
    const auditCreates: unknown[] = [];
    const txClient = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      adminAuditLog: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn(async (arg: unknown) => {
          auditCreates.push(arg);
          return arg;
        }),
      },
      match: {
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'match-1' }),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      contest: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: 'contest-1' }),
      },
      scoringRuleSet: {
        upsert: vi.fn().mockResolvedValue({ version: 'v1.0' }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue({ id: 'existing-admin-1', email: 'owner@pitchxi.app' }),
        upsert: vi.fn().mockResolvedValue({ id: 'demo-user-1' }),
      },
      player: {
        create: vi.fn(async () => ({ id: `player-${++playerCounter}` })),
      },
      fantasyTeam: {
        create: vi.fn().mockResolvedValue({ id: 'team-1' }),
      },
      contestParticipant: {
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const rootClient = {
      adminAuditLog: { findFirst: vi.fn().mockResolvedValue(null) },
      match: { count: vi.fn().mockResolvedValue(0) },
      contest: { count: vi.fn().mockResolvedValue(0) },
      $transaction: vi.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    } as unknown as PrismaClient;

    const result = await ensureDatabaseSeededOnce(rootClient);

    expect(result.seeded).toBe(true);
    expect(result.reason).toBe('seeded');
    expect(txClient.user.findFirst).toHaveBeenCalledTimes(1);
    expect(auditCreates).toEqual([
      {
        data: {
          adminUserId: 'existing-admin-1',
          action: 'SEED_DATABASE',
          target: 'Demo Cricket Fixtures & Virtual Contests',
        },
      },
    ]);
  });

  it('defaults seeded admin credentials to admin@gmail.com and admin@123', async () => {
    type AdminUpsertArg = { where: { email: string }; create: { email: string; passwordHash: string; role: string } };
    const upsertMock = vi.fn(async (arg: AdminUpsertArg) => ({ id: 'admin-1', email: arg.create.email }));
    const mockDb = {
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
        upsert: upsertMock,
      },
    } as unknown as NonNullable<Parameters<typeof ensureSeedAdmin>[0]>['client'];

    const prevEmail = process.env.SEED_ADMIN_EMAIL;
    const prevPassword = process.env.SEED_ADMIN_PASSWORD;
    delete process.env.SEED_ADMIN_EMAIL;
    delete process.env.SEED_ADMIN_PASSWORD;

    try {
      const admin = await ensureSeedAdmin({ client: mockDb, reuseExistingAdmin: true });
      const upsertArg = upsertMock.mock.calls[0][0];
      expect(admin.email).toBe('admin@gmail.com');
      expect(upsertArg.create.role).toBe('ADMIN');
      expect(await bcrypt.compare('admin@123', upsertArg.create.passwordHash)).toBe(true);
    } finally {
      if (prevEmail !== undefined) process.env.SEED_ADMIN_EMAIL = prevEmail;
      if (prevPassword !== undefined) process.env.SEED_ADMIN_PASSWORD = prevPassword;
    }
  });
});
