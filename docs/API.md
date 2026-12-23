# REST API Reference

Base path: `/api/v1`

All protected endpoints require:

```http
Authorization: Bearer <access_token>
```

## 1. Response convention

```json
{
  "success": true,
  "data": {},
  "meta": null
}
```

Errors use `{ "success": false, "error": { "code": "...", "message": "...", "details": [] } }`.

## 2. Authentication and profile

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | No | Create account |
| POST | `/auth/login` | No | Login |
| POST | `/auth/refresh` | Refresh token | Rotate tokens |
| POST | `/auth/logout` | Yes | Revoke refresh token |
| GET | `/users/me` | Yes | Current profile |
| PATCH | `/users/me` | Yes | Update profile |

Example registration body:

```json
{
  "name": "Demo User",
  "email": "demo@example.com",
  "password": "use-a-strong-password"
}
```

## 3. Matches and players

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/matches?status=UPCOMING&page=1&limit=20` | Optional | List matches |
| GET | `/matches/:matchId` | Optional | Match detail |
| GET | `/matches/:matchId/players?role=BAT` | Optional | Match players |
| GET | `/matches/:matchId/contests` | Yes | Available contests |

## 4. Fantasy teams

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/matches/:matchId/teams` | Yes | Create team |
| GET | `/teams/:teamId` | Yes | Team detail |
| PATCH | `/teams/:teamId` | Yes | Update team before lock |
| GET | `/users/me/teams?matchId=` | Yes | User teams for a match |

Example create-team body:

```json
{
  "name": "My XI",
  "playerIds": [
    "player-uuid-01",
    "player-uuid-02",
    "player-uuid-03",
    "player-uuid-04",
    "player-uuid-05",
    "player-uuid-06",
    "player-uuid-07",
    "player-uuid-08",
    "player-uuid-09",
    "player-uuid-10",
    "player-uuid-11"
  ],
  "captainPlayerId": "player-uuid-01",
  "viceCaptainPlayerId": "player-uuid-02"
}
```

The IDs above are placeholders. The API must validate all players belong to the requested match.

## 5. Contests and leaderboard

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/contests/:contestId/join` | Yes | Join with a saved team |
| GET | `/contests/:contestId` | Yes | Contest detail |
| GET | `/contests/:contestId/leaderboard?page=1&limit=50` | Yes | Rankings |
| GET | `/matches/:matchId/leaderboard` | Yes | Match-wide rankings |
| GET | `/matches/:matchId/points` | Yes | Current points summary |

Example join body:

```json
{
  "teamId": "fantasy-team-uuid"
}
```

## 6. Admin endpoints

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/admin/matches` | ADMIN | Create match |
| PATCH | `/admin/matches/:id` | ADMIN | Update match |
| POST | `/admin/matches/:id/players` | ADMIN | Add players |
| PATCH | `/admin/players/:id` | ADMIN | Update player |
| POST | `/admin/matches/:id/contests` | ADMIN | Create contest |
| POST | `/admin/matches/:id/performance` | ADMIN | Add mock performance |
| POST | `/admin/matches/:id/recalculate` | ADMIN | Recalculate scores |

## 7. Validation and status codes

- `400`: malformed request.
- `401`: missing/invalid authentication.
- `403`: authenticated but not authorized.
- `404`: resource not found.
- `409`: conflict, such as contest closed or duplicate join.
- `422`: valid JSON but invalid business rules.
- `500`: unexpected server error.

## 8. API rules

- Paginate list endpoints.
- Return only fields required by the client.
- Never accept points or ranking from Flutter.
- Re-check match and contest state inside write transactions.
- Document request/response schemas in OpenAPI.
