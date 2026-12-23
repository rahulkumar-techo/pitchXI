# Backend Implementation Guide

## 1. Stack

- Node.js LTS
- Express
- TypeScript
- Prisma
- PostgreSQL
- Zod
- bcrypt (or Argon2)
- JWT
- Helmet, CORS and rate limiting
- Pino or Winston structured logging
- Swagger/OpenAPI

## 2. Suggested folder structure

```text
backend/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── config/
│   ├── common/
│   │   ├── errors/
│   │   ├── middleware/
│   │   └── types/
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── matches/
│   │   ├── players/
│   │   ├── teams/
│   │   ├── contests/
│   │   ├── scoring/
│   │   └── leaderboard/
│   ├── integrations/
│   ├── jobs/
│   ├── app.ts
│   └── server.ts
├── tests/
├── .env.example
├── package.json
└── tsconfig.json
```

## 3. Module pattern

Each feature should follow:

```text
teams/
├── teams.routes.ts
├── teams.controller.ts
├── teams.service.ts
├── teams.schema.ts
├── teams.repository.ts   # optional abstraction
└── teams.test.ts
```

- Route: URL and middleware wiring.
- Schema: Zod request validation.
- Controller: HTTP input/output only.
- Service: business rules and transactions.
- Repository: optional data-access abstraction when it adds value.

## 4. API response format

Success:

```json
{
  "success": true,
  "data": {},
  "meta": null
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The selected team is invalid.",
    "details": []
  }
}
```

Use correct HTTP status codes: 200, 201, 400, 401, 403, 404, 409, 422 and 500.

## 5. Security checklist

- Hash passwords; never log credentials or tokens.
- Store refresh tokens securely and support revocation/rotation.
- Validate request bodies, params and query strings.
- Apply Helmet and a restrictive CORS allowlist.
- Rate-limit login and registration.
- Use parameterized database access through Prisma.
- Enforce authorization at service/route boundaries.
- Keep secrets out of source control.
- Limit upload size and validate MIME type if uploads are added.
- Add audit logs for admin changes and scoring changes.

## 6. Build order

1. App bootstrap, config validation, logging and error middleware.
2. Prisma schema, migration and seed.
3. Auth and user profile.
4. Match and player read APIs.
5. Fantasy team service and validation.
6. Contest join transaction.
7. Scoring service and leaderboard.
8. Admin routes.
9. OpenAPI documentation and integration tests.
