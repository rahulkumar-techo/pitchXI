import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma.js';
import { seedDemoData } from '../src/modules/admin/seed.service.js';

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin#PitchXI2026';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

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

  const result = await seedDemoData({
    adminUserId: admin.id,
    demoPassword: process.env.SEED_DEMO_PASSWORD || 'Demo#PitchXI2026',
  });
  console.log(result.message);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
