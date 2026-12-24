# Local Development and Deployment

## 1. Local prerequisites

- Node.js LTS and npm
- Flutter SDK and Android toolchain
- Docker Engine / Docker Desktop
- Git
- PostgreSQL client (optional)

## 2. Local services

A minimal Docker Compose setup should run PostgreSQL. Add Redis only when background jobs or caching are introduced.

Example `docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: fantasy-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: fantasy_app
      POSTGRES_USER: fantasy_user
      POSTGRES_PASSWORD: change_me_locally
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U fantasy_user -d fantasy_app"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  postgres_data:
```

Use a unique strong password outside local development. Do not expose PostgreSQL publicly in production.

## 3. Backend setup

From `backend/`:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run dev
```

Adapt script names to the actual `package.json`.

### Seeding a remote Neon database

#### Automatic once-only seeding on Render deploy (default)

When `node dist/src/server.js` boots (with `AUTO_SEED_ON_EMPTY=true`, the default), `ensureDatabaseSeededOnce()` runs automatically inside a PostgreSQL advisory transaction lock:

- **First deploy on an empty database** (`0` matches, `0` contests, and no `SEED_DATABASE` audit log): initializes scoring rules, reuses an existing admin or creates `admin@gmail.com` (default password `admin@123`, configurable via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`), seeds the initial demo fixtures (`IND vs AUS`, `MI vs CSK`, `ENG vs SA`, 16 players, 2 contests), and records a `SEED_DATABASE` marker in `AdminAuditLog`.
- **Subsequent deploys or restarts:** immediately skips seeding (`already_seeded` or `database_not_empty`), so already-seeded data is never duplicated or re-inserted even if demo fixtures are later edited or removed. Set `AUTO_SEED_ON_EMPTY=false` in Render environment variables to disable startup seeding completely.

#### Manual CLI seeding (from local machine)

To migrate and seed a Neon PostgreSQL database directly from your machine without exporting `DATABASE_URL` globally:

```powershell
cd backend
npm run seed:neon -- "postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
```

If migrations have already been applied (for example, by Render on startup), run only the idempotent seed step:

```powershell
npm run seed -- "postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
```

You can also seed manually from the **Admin Dashboard -> Overview -> Seed Demo Data** button (`POST /api/v1/admin/seed`).

#### Neon connection troubleshooting (`P1001` / DNS error)

- **DNS resolution failed on Windows/ISP:** Verify with `Resolve-DnsName <neon-host> -Server 8.8.8.8` and `Test-NetConnection <neon-host> -Port 5432`. If public DNS resolves the host while system DNS fails, set Windows IPv4 DNS to `8.8.8.8` / `1.1.1.1` and run `ipconfig /flushdns`, or seed through the deployed Admin Dashboard over HTTPS (`443`).
- **Pooled (`-pooler`) vs Direct URL:** `npm run seed:neon` automatically switches `-pooler.` Neon hosts to the direct unpooled host for `prisma migrate deploy` and sets `connect_timeout=15` when omitted.

## 4. Flutter setup

From `mobile/flutter_app/`:

```bash
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1
```

For a physical device, use the development machine's reachable LAN IP or a deployed HTTPS URL rather than `10.0.2.2`.

## 5. Production topology

```mermaid
flowchart TB
  CLIENT[Flutter App] --> NGINX[Nginx / HTTPS]
  ADMIN[Admin Web] --> NGINX
  NGINX --> API[Express API]
  API --> DB[(Private PostgreSQL)]
  API -. optional .-> REDIS[(Private Redis)]
  WORKER[Optional Worker] --> DB
  WORKER --> REDIS
```

## 6. Production checklist

- Use HTTPS.
- Keep database and Redis on private networks.
- Use strong secrets from a secret manager or protected environment file.
- Run migrations as a controlled release step.
- Configure backups and test restoration.
- Configure log rotation and health checks.
- Set request size limits, CORS allowlist and rate limits.
- Run the app as a non-root user where practical.
- Monitor API errors, latency, database connections and disk usage.
- Never use demo credentials or seed users in production.
