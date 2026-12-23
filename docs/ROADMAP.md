# Development Roadmap

The schedule below is a suggested sequence, not a fixed deadline. Prioritize a working vertical slice over building every screen independently.

## Phase 1 — Foundation
- [ ] Create repository and project structure.
- [ ] Bootstrap Express + TypeScript.
- [ ] Configure PostgreSQL and Prisma.
- [ ] Create Flutter app, theme and routing.
- [ ] Add environment configuration and health endpoint.

**Exit criteria:** Flutter can call the backend health endpoint.

## Phase 2 — Authentication and discovery
- [ ] Register, login, refresh and logout.
- [ ] User profile.
- [ ] Seed demo matches and players.
- [ ] Home match listing and match details.

**Exit criteria:** A user can sign in and browse seeded matches.

## Phase 3 — Team builder
- [ ] Player filters by role.
- [ ] Selection state and credit calculation.
- [ ] Server-side team validator.
- [ ] Captain and vice-captain assignment.
- [ ] Team save and preview.

**Exit criteria:** Valid team saves; invalid team is rejected by the API.

## Phase 4 — Contests
- [ ] Admin creates virtual contests.
- [ ] Contest listing and details.
- [ ] Transaction-safe join endpoint.
- [ ] My contests.

**Exit criteria:** User can join a contest with their saved team.

## Phase 5 — Scoring
- [ ] Configurable scoring rules.
- [ ] Admin mock-performance entry.
- [ ] Idempotent score calculation.
- [ ] Participant totals and leaderboard.

**Exit criteria:** Admin can update mock stats and user sees updated leaderboard.

## Phase 6 — Polish and delivery
- [ ] Admin dashboard.
- [ ] Light/dark theme refinement.
- [ ] Loading, empty and error states.
- [ ] Backend and Flutter automated tests.
- [ ] Docker deployment and documentation.
- [ ] Demo script and screenshots.

**Exit criteria:** A repeatable end-to-end portfolio demonstration.

## Later enhancements
- Real cricket data provider adapter.
- Socket.IO leaderboard updates.
- Redis cache and BullMQ worker.
- Push notifications.
- Analytics and observability.
- Additional sports only if product scope expands.
