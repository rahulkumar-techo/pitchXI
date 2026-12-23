import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/prisma.js';
import { sendSuccess } from './common/types/api-response.js';
import { errorHandler, notFoundHandler } from './common/middleware/error.middleware.js';
import { DEFAULT_SCORING_RULES_V1 } from './modules/scoring/scoring.calculator.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { teamsRouter } from './modules/teams/teams.routes.js';
import { contestsRouter } from './modules/contests/contests.routes.js';
import { matchScoringRouter } from './modules/scoring/leaderboard.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { groupsRouter } from './modules/groups/groups.routes.js';

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'PitchXI Fantasy Cricket API',
    version: '1.0.0',
    description: 'Virtual-points fantasy cricket REST API for PitchXI mobile and admin dashboard.',
  },
  servers: [{ url: env.API_PREFIX }],
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register user' } },
    '/auth/login': { post: { summary: 'Sign in' } },
    '/matches': { get: { summary: 'List matches' } },
    '/matches/{matchId}/teams': { post: { summary: 'Create 11-player fantasy team' } },
    '/contests/{contestId}/join': { post: { summary: 'Join virtual contest' } },
    '/contests/{contestId}/leaderboard': { get: { summary: 'Contest leaderboard' } },
    '/admin/matches/{id}/recalculate': { post: { summary: 'Recalculate match scores' } },
  },
};

export function createApp() {
  const app = express();
  // Trust the first reverse-proxy hop (Render/Nginx) so express-rate-limit reads client IP safely
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOriginList,
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(pinoHttp({ logger }));

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  const api = express.Router();
  api.get('/health', (_req, res) => {
    sendSuccess(res, { status: 'ok', service: 'pitchxi-backend', timestamp: new Date().toISOString() });
  });

  api.get('/scoring-rules/active', async (_req, res, next) => {
    try {
      const ruleSet = await prisma.scoringRuleSet.findFirst({ where: { isActive: true } });
      if (!ruleSet) {
        sendSuccess(res, { version: DEFAULT_SCORING_RULES_V1.version, rules: DEFAULT_SCORING_RULES_V1 });
        return;
      }
      sendSuccess(res, { version: ruleSet.version, rules: ruleSet.rulesJson });
    } catch (err) {
      next(err);
    }
  });

  api.use('/auth', authRouter);
  api.use('/users', usersRouter);
  api.use('/matches', matchesRouter);
  api.use('/', teamsRouter);
  api.use('/contests', contestsRouter);
  api.use('/matches', matchScoringRouter);
  api.use('/payments', paymentsRouter);
  api.use('/groups', groupsRouter);
  api.use('/admin', adminRouter);

  app.use(env.API_PREFIX, api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
