import { execFileSync } from 'node:child_process';
import dns from 'node:dns/promises';
import { isIP } from 'node:net';
import dotenv from 'dotenv';

interface SeedCliOptions {
  shouldMigrate: boolean;
  databaseUrl?: string;
}

function parseSeedArgs(argv: string[]): SeedCliOptions {
  let shouldMigrate = false;
  let databaseUrl: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--migrate') {
      shouldMigrate = true;
    } else if (arg.startsWith('--url=')) {
      databaseUrl = arg.slice('--url='.length).trim();
    } else if (arg === '--url' && argv[i + 1]) {
      databaseUrl = argv[i + 1].trim();
      i += 1;
    } else if (!arg.startsWith('-') && !databaseUrl) {
      databaseUrl = arg.trim();
    }
  }

  return { shouldMigrate, databaseUrl };
}

function isPostgresUrl(value: string): boolean {
  return value.startsWith('postgresql://') || value.startsWith('postgres://');
}

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function withRemoteDefaults(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    // Give serverless databases like Neon extra time to wake from auto-suspend.
    if (!isLocalHost(parsed.hostname) && !parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function toDirectNeonUrl(rawUrl: string): { url: string; changed: boolean } {
  try {
    const parsed = new URL(rawUrl);
    // Prisma migrate needs Neon's direct endpoint for advisory locks instead of PgBouncer (-pooler).
    if (parsed.hostname.endsWith('.neon.tech') && parsed.hostname.includes('-pooler.')) {
      parsed.hostname = parsed.hostname.replace('-pooler.', '.');
      return { url: parsed.toString(), changed: true };
    }
  } catch {
    // Fall back to original URL if parsing fails.
  }
  return { url: rawUrl, changed: false };
}

function maskUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return 'database';
  }
}

async function verifyDnsResolution(rawUrl: string): Promise<void> {
  let hostname: string;
  try {
    hostname = new URL(rawUrl).hostname;
  } catch {
    return;
  }

  if (!hostname || isLocalHost(hostname) || isIP(hostname) !== 0) {
    return;
  }

  try {
    await dns.lookup(hostname);
  } catch (err) {
    const code = err instanceof Error && 'code' in err ? String(err.code) : 'DNS_ERROR';
    const publicResolver = new dns.Resolver();
    publicResolver.setServers(['8.8.8.8', '1.1.1.1']);

    try {
      const ips = await publicResolver.resolve4(hostname);
      console.error(`DNS resolution failed for "${hostname}" on your system/ISP DNS (${code}),`);
      console.error(`while public DNS (8.8.8.8) resolved it to: ${ips.join(', ')}.`);
      console.error('');
      console.error('Fix options:');
      console.error('  1. Set Windows IPv4 DNS to 8.8.8.8 / 1.1.1.1 and run: ipconfig /flushdns');
      console.error('  2. Or seed via Admin Dashboard ("Seed Demo Data") or POST /api/v1/admin/seed.');
    } catch {
      console.error(`Could not resolve database host "${hostname}" (${code}).`);
      console.error('Check your network/DNS connection or verify the connection string in Neon Console.');
    }
    process.exit(1);
  }
}

async function main() {
  const { shouldMigrate, databaseUrl } = parseSeedArgs(process.argv.slice(2));

  if (databaseUrl) {
    if (!isPostgresUrl(databaseUrl)) {
      console.error('Invalid database URL. Expected a postgresql:// or postgres:// connection string.');
      process.exit(1);
    }
    process.env.DATABASE_URL = withRemoteDefaults(databaseUrl);
  } else if (shouldMigrate) {
    console.error('Missing Neon database URL.');
    console.error('Usage: npm run seed:neon -- "postgresql://USER:PASSWORD@HOST/DB?sslmode=require"');
    process.exit(1);
  } else if (!process.env.DATABASE_URL) {
    dotenv.config();
  }

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Pass a connection string or set it in .env.');
    process.exit(1);
  }

  await verifyDnsResolution(process.env.DATABASE_URL);

  if (shouldMigrate) {
    const prismaCliPath = require.resolve('prisma/build/index.js');
    const direct = toDirectNeonUrl(process.env.DATABASE_URL);
    let migrateUrl = process.env.DATABASE_URL;

    if (direct.changed) {
      try {
        await dns.lookup(new URL(direct.url).hostname);
        migrateUrl = direct.url;
        console.log(`Using direct Neon endpoint for migrations: ${maskUrl(migrateUrl)}`);
      } catch {
        // Keep the provided URL if the unpooled host is unreachable on this network.
      }
    }

    console.log(`Applying migrations to ${maskUrl(migrateUrl)}...`);
    try {
      execFileSync(process.execPath, [prismaCliPath, 'migrate', 'deploy'], {
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: migrateUrl },
      });
    } catch {
      console.error('Prisma migration failed. Seed aborted.');
      process.exit(1);
    }
  }

  // Import Prisma lazily so it initializes with the CLI-provided DATABASE_URL.
  const [{ prisma }, { ensureSeedAdmin, seedDemoData }] = await Promise.all([
    import('../src/config/prisma.js'),
    import('../src/modules/admin/seed.service.js'),
  ]);

  try {
    const admin = await ensureSeedAdmin({
      email: process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com',
      password: process.env.SEED_ADMIN_PASSWORD || 'admin@123',
    });

    const result = await seedDemoData({
      adminUserId: admin.id,
      demoPassword: process.env.SEED_DEMO_PASSWORD || 'Demo#PitchXI2026',
    });
    console.log(result.message);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
