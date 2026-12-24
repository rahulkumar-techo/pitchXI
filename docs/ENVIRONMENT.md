# Environment Variables

Create `backend/.env` locally. Keep it out of Git. Commit only `.env.example`.

## Backend `.env.example`

```dotenv
NODE_ENV=development
PORT=3000
API_PREFIX=/api/v1

DATABASE_URL=postgresql://fantasy_user:change_me_locally@localhost:5432/fantasy_app?schema=public

JWT_ACCESS_SECRET=replace_with_long_random_secret
JWT_REFRESH_SECRET=replace_with_another_long_random_secret
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d

CORS_ORIGINS=http://localhost:3000,http://localhost:5173

LOG_LEVEL=debug
AUTO_SEED_ON_EMPTY=true
```

## Flutter configuration

Pass the API base URL at build/run time:

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1
```

For a physical device, use the host machine's LAN address. For production, use an HTTPS domain.

## Admin Web Dashboard (`admin/web-dashboard/.env.example`)

Create `admin/web-dashboard/.env` locally (gitignored) and set `VITE_API_BASE_URL` in Vercel Environment Variables for production builds:

```dotenv
VITE_API_BASE_URL=https://pitchxi.onrender.com/api/v1
```

For local backend development, set `VITE_API_BASE_URL=http://localhost:3000/api/v1` (or omit it to use Vite's `/api` dev proxy).

## Secret handling

- Generate secrets with a cryptographically secure random generator.
- Never commit `.env`.
- Never embed JWT secrets, database credentials or provider API keys in Flutter.
- Restrict production environment-file permissions.
- Rotate secrets if they are exposed.
