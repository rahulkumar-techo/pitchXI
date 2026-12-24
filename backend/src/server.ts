import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';
import { ensureDatabaseSeededOnce } from './modules/admin/seed.service.js';

async function startServer() {
  if (env.AUTO_SEED_ON_EMPTY && env.NODE_ENV !== 'test') {
    try {
      const seedResult = await ensureDatabaseSeededOnce();
      if (seedResult.seeded) {
        logger.info(seedResult.message);
      } else {
        logger.info({ reason: seedResult.reason }, 'Startup auto-seed skipped');
      }
    } catch (err) {
      logger.error({ err }, 'Startup auto-seed check failed');
    }
  }

  const app = createApp();

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    logger.info(`PitchXI API listening on http://0.0.0.0:${env.PORT}${env.API_PREFIX}`);
  });

  async function shutdown(signal: string) {
    logger.info({ signal }, 'Shutting down server');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
