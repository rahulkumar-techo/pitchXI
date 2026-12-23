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
