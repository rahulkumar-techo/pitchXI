# Database Design

PostgreSQL is the source of truth. Prisma manages schema and migrations.

## 1. Core entities

```mermaid
erDiagram
  USER ||--o{ FANTASY_TEAM : creates
  MATCH ||--o{ PLAYER : includes
  MATCH ||--o{ FANTASY_TEAM : has
  FANTASY_TEAM ||--|{ FANTASY_TEAM_PLAYER : contains
  PLAYER ||--o{ FANTASY_TEAM_PLAYER : selected
  MATCH ||--o{ CONTEST : offers
  CONTEST ||--o{ CONTEST_PARTICIPANT : has
  USER ||--o{ CONTEST_PARTICIPANT : joins
  FANTASY_TEAM ||--o{ CONTEST_PARTICIPANT : enters
  MATCH ||--o{ PLAYER_PERFORMANCE : records
  PLAYER ||--o{ PLAYER_PERFORMANCE : earns
  PLAYER_PERFORMANCE ||--o{ POINT_LEDGER : generates
```

## 2. Tables and key fields

### User
- `id` UUID primary key
- `name`
- `email` unique
- `passwordHash`
- `role` enum: USER, ADMIN, SUPER_ADMIN
- `createdAt`, `updatedAt`

### Match
- `id` UUID
- `title`
- `teamAName`, `teamBName`
- `teamACode`, `teamBCode`
- `venue`
- `startsAt`
- `status` enum: UPCOMING, LIVE, COMPLETED, CANCELLED
- `createdAt`, `updatedAt`

### Player
- `id` UUID
- `matchId` foreign key
- `realTeamCode`
- `name`
- `role` enum: WK, BAT, AR, BOWL
- `credits` decimal
- `isAvailable`
- optional `imageUrl`

A match-specific player record is acceptable for the MVP. A later iteration can normalize a global Player entity and a MatchSquad relation.

### FantasyTeam
- `id` UUID
- `userId`, `matchId` foreign keys
- `name`
- `captainPlayerId`, `viceCaptainPlayerId`
- `createdAt`, `updatedAt`

### FantasyTeamPlayer
- `id` UUID
- `fantasyTeamId`, `playerId` foreign keys
- unique constraint on `(fantasyTeamId, playerId)`

### Contest
- `id` UUID
- `matchId`
- `name`
- `entryPoints` integer (virtual points only)
- `maxParticipants`
- `status` enum: OPEN, LOCKED, COMPLETED
- `scoringRuleVersion`

### ContestParticipant
- `id` UUID
- `contestId`, `userId`, `fantasyTeamId`
- `points` decimal default 0
- `rank` nullable integer
- unique constraint on `(contestId, userId, fantasyTeamId)`; add a stricter unique rule if one entry per user is required.

### PlayerPerformance
- `id` UUID
- `matchId`, `playerId`
- performance fields such as runs, balls, fours, sixes, wickets, catches, stumpings and run-outs
- `sourceEventId` nullable unique provider/event identifier
- `updatedAt`

### PointLedger
- `id` UUID
- `fantasyTeamId`
- `playerId`
- `sourceEventId` or performance version
- `basePoints`
- `multiplier`
- `totalPoints`
- `scoringRuleVersion`
- `createdAt`

## 3. Important constraints and indexes

- Unique email on User.
- Index Match on `(status, startsAt)`.
- Index Player on `(matchId, role, isAvailable)`.
- Index FantasyTeam on `(userId, matchId)`.
- Unique `(fantasyTeamId, playerId)`.
- Index Contest on `(matchId, status)`.
- Index ContestParticipant on `(contestId, points DESC)`.
- Use foreign keys and appropriate delete policies.
- Use decimal or integer minor units for credits/points; avoid floating-point arithmetic for scoring.

## 4. Transaction boundaries

### Save fantasy team
Within a transaction:
1. Verify match is UPCOMING.
2. Load selected players for that match.
3. Validate 11 unique players, role limits, credits and real-team cap.
4. Validate captain and vice-captain are selected and different.
5. Create/update team and team-player rows.

### Join contest
Within a transaction:
1. Lock or safely check contest capacity.
2. Verify contest is OPEN and match has not started.
3. Verify team belongs to current user and same match.
4. Enforce entry rules and duplicate-entry policy.
5. Create participant.
6. Commit.

Use an appropriate isolation strategy or row-level locking to prevent two simultaneous joins from exceeding contest capacity.

## 5. Migration policy

- Commit Prisma migrations to source control.
- Never edit a migration already applied to shared/production environments.
- Back up production before destructive schema changes.
- Use idempotent seed scripts (`AUTO_SEED_ON_EMPTY` one-time Render startup seed, `npm run seed`, `npm run seed:neon -- "<neon_url>"`, or `POST /api/v1/admin/seed` in the admin dashboard) for repeatable demo data. Startup auto-seed records a `SEED_DATABASE` marker in `AdminAuditLog` so subsequent deployments never re-seed.
