import { z } from 'zod';

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(40),
  playerIds: z.array(z.string().uuid()).length(11, 'Exactly 11 players must be selected'),
  captainPlayerId: z.string().uuid(),
  viceCaptainPlayerId: z.string().uuid(),
});

export const updateTeamSchema = createTeamSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided to update'
);
