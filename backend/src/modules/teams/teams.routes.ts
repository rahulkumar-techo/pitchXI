import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { createTeamSchema, updateTeamSchema } from './teams.schema.js';
import * as teamsService from './teams.service.js';

const matchIdParams = z.object({ matchId: z.string().uuid() });
const teamIdParams = z.object({ teamId: z.string().uuid() });

export const teamsRouter = Router();

teamsRouter.post(
  '/matches/:matchId/teams',
  requireAuth,
  validateRequest({ params: matchIdParams, body: createTeamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.createFantasyTeam(req.user!.userId, req.params.matchId, req.body);
      sendSuccess(res, team, null, 201);
    } catch (err) {
      next(err);
    }
  }
);

teamsRouter.get(
  '/teams/:teamId',
  requireAuth,
  validateRequest({ params: teamIdParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.getFantasyTeamById(req.user!.userId, req.params.teamId);
      sendSuccess(res, team);
    } catch (err) {
      next(err);
    }
  }
);

teamsRouter.patch(
  '/teams/:teamId',
  requireAuth,
  validateRequest({ params: teamIdParams, body: updateTeamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamsService.updateFantasyTeam(req.user!.userId, req.params.teamId, req.body);
      sendSuccess(res, team);
    } catch (err) {
      next(err);
    }
  }
);
