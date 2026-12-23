# System Architecture

## 1. Architecture choice

Use a **modular monolith** for the Express backend. It keeps deployment simple while separating domain responsibilities. Do not introduce microservices for the MVP.

## 2. High-level architecture

```mermaid
flowchart TB
  APP[Flutter Mobile App] --> API[Express REST API]
  ADMIN[React Admin Web] --> API
  API --> AUTH[Auth Module]
  API --> MATCH[Match and Player Modules]
  API --> TEAM[Fantasy Team Module]
  API --> CONTEST[Contest Module]
  API --> SCORE[Scoring Module]
  API --> LEADER[Leaderboard Module]
  AUTH --> DB[(PostgreSQL)]
  MATCH --> DB
  TEAM --> DB
  CONTEST --> DB
  SCORE --> DB
  LEADER --> DB
  API -. optional cache .-> REDIS[(Redis)]
  PROVIDER[External Cricket Data Provider - later] --> WORKER[Background Worker]
  WORKER --> SCORE
```

## 3. Backend module boundaries

- `auth`: registration, login, refresh, logout.
- `users`: profile and account preferences.
- `matches`: match lifecycle and metadata.
- `players`: player identity, role, team and credits.
- `teams`: fantasy team composition and captaincy.
- `contests`: contest configuration and participation.
- `scoring`: performance events, scoring rules and point ledger.
- `leaderboard`: rankings and tie-breaking.
- `admin`: privileged operations and audit trail.
- `notifications`: optional push and in-app notifications.

Each module should own its routes, controller, service, validation schemas and tests. Shared database access can use Prisma initially.

## 4. Request flow

1. Flutter sends an HTTPS request with an access token.
2. Express middleware validates the token and attaches the authenticated user.
3. Route validation checks path, query and body.
4. Controller calls a domain service.
5. Service applies business rules and uses Prisma.
6. Database transaction commits.
7. API returns a consistent response envelope.

## 5. Trust boundaries

- Flutter is an untrusted client.
- Never accept fantasy points, total credits, user role, match status or contest capacity from the client as authoritative.
- Admin actions require server-side role checks.
- Scoring inputs must come from trusted admin operations or a verified provider integration.
- Use rate limits on authentication and sensitive endpoints.

## 6. Real-time strategy

MVP can refresh leaderboard by polling every 15–30 seconds. Add Socket.IO later:
- Authenticate socket connections.
- Join rooms such as `match:{matchId}` and `contest:{contestId}`.
- Emit leaderboard updates only after a committed scoring update.
- Do not treat socket payloads as authoritative; clients can refetch via REST.

## 7. Scalability path

1. Start with one Express deployment and PostgreSQL.
2. Add indexes and query pagination based on observed usage.
3. Add Redis for cache and rate limiting only when useful.
4. Move scoring recalculation to BullMQ worker if it becomes expensive.
5. Add a cricket provider adapter behind an integration interface.
6. Split services only when independent scaling or team ownership justifies the operational cost.
