# Fantasy Cricket App

A Dream11-inspired fantasy cricket application built with **Flutter**, **Node.js + Express**, **TypeScript**, and **PostgreSQL**.

> Project profile: portfolio / college project · Cricket only · Hybrid dark/light UI · Mock match data for MVP · Virtual points only.

This project is an independent learning/portfolio implementation. Use original branding, layouts, icons, and assets; do not copy Dream11's proprietary interface or identity.

## Product goals

- Deliver a polished, responsive fantasy-cricket mobile experience.
- Let users browse matches, build an 11-player fantasy team, choose captain and vice-captain, join virtual contests, and view rankings.
- Keep business rules and scoring on the server.
- Use mock data first so the complete user journey can be demonstrated without a paid sports-data provider.

## Technology stack

| Area | Choice |
|---|---|
| Mobile | Flutter, Dart |
| State management | Riverpod (recommended) |
| Navigation | go_router |
| HTTP | Dio |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Validation | Zod |
| Authentication | JWT access + refresh tokens, bcrypt |
| Real-time | Socket.IO (optional in MVP) |
| Cache / jobs | Redis + BullMQ (later phase) |
| API docs | OpenAPI / Swagger |
| Local environment | Docker Compose |

## Documentation

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [UI/UX design system](docs/UI_UX_GUIDE.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [Backend implementation](docs/BACKEND.md)
- [API reference](docs/API.md)
- [Flutter implementation](docs/FLUTTER.md)
- [Scoring engine](docs/SCORING_ENGINE.md)
- [Admin panel](docs/ADMIN.md)
- [Testing strategy](docs/TESTING.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Development roadmap](docs/ROADMAP.md)
- [Environment variables](docs/ENVIRONMENT.md)

## MVP scope

### Included
- Registration, login, profile
- Upcoming / live / completed match listing
- Match details and player list
- Fantasy team creation with 11 players
- Role limits, credit cap, team-composition validation
- Captain and vice-captain selection
- Team preview
- Virtual contests and contest participation
- Mock scoring and leaderboard
- Basic admin operations for matches, players, contests and scoring

### Excluded from MVP
- Real-money entry, wallet, deposits, withdrawals, prizes or payouts
- Referral and promotional systems
- Multiple sports
- Complex identity verification
- Production-grade live score provider integration

## Suggested repository layout

```text
fantasy-app/
├── mobile/
│   └── flutter_app/
├── backend/
│   └── src/
├── admin/
│   └── web-dashboard/
├── docs/
├── docker-compose.yml
└── README.md
```

## Quick start

The exact commands and environment variables are documented in [Deployment](docs/DEPLOYMENT.md) and [Environment](docs/ENVIRONMENT.md).

1. Install Node.js LTS, npm, Flutter SDK, and Docker.
2. Start PostgreSQL with Docker Compose.
3. Configure `backend/.env`.
4. Install backend dependencies, run Prisma migrations, and seed demo data.
5. Start the Express API.
6. Configure the Flutter API base URL and run the app.

## Core product flow

```mermaid
flowchart TD
  A[Launch] --> B[Login / Register]
  B --> C[Home]
  C --> D[Select Match]
  D --> E[Match Details]
  E --> F[Create Team]
  F --> G[Select 11 Players]
  G --> H[Choose Captain and Vice-Captain]
  H --> I[Save Team]
  I --> J[Join Virtual Contest]
  J --> K[View Points]
  K --> L[Leaderboard]
```

## Important product and legal boundary

This repository describes a virtual-points portfolio project. Real-money fantasy contests can trigger gambling, gaming, consumer-protection, tax, payments, age-verification, and state-specific legal requirements. Do not enable deposits, paid entry, cash prizes, or withdrawals without qualified legal review and the required compliance work in every target jurisdiction.
