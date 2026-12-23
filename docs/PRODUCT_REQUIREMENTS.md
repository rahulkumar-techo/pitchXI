# Product Requirements Document

## 1. Product overview

Build a fantasy cricket mobile app with an intuitive team-building flow and a premium visual identity. Users select real-world players for a fictional match, assign captain and vice-captain, enter a virtual contest, and track points.

## 2. Goals

- Complete the main fantasy workflow end-to-end.
- Make the interface feel polished and sports-focused.
- Demonstrate sound backend validation and data modelling.
- Keep the MVP achievable by using admin-managed mock data.

## 3. User roles

| Role | Permissions |
|---|---|
| Guest | View onboarding and sign-in screens |
| User | Browse matches, create teams, join virtual contests, view rankings |
| Admin | Manage matches, teams, players, contests, scoring rules and demo data |
| Super admin (optional) | Manage admins and global configuration |

## 4. Functional requirements

### Authentication
- Register with name, email and password.
- Login and logout.
- Hash passwords with bcrypt or Argon2.
- Issue short-lived access tokens and rotating refresh tokens.
- Provide a profile endpoint.

### Match discovery
- Tabs or filters for Upcoming, Live and Completed.
- Match card displays teams, logos/initials, start time, status and countdown.
- Match detail displays squads, match metadata and available contests.
- MVP match data is seeded or managed by admin.

### Player selection
- Filter by WK, BAT, AR, BOWL.
- Display player name, team, role, credits and selection state.
- Display selected count and remaining credits.
- Prevent invalid selection immediately in the UI and revalidate on the API.

### Team creation
- Select exactly 11 players.
- Enforce credit cap and role limits.
- Enforce maximum players from one real-world team.
- Select exactly one captain and one vice-captain.
- Preview the saved team in a cricket-ground layout.
- Lock editing after match start.

### Contests
- List virtual contests for a match.
- Display entry points, participant count, maximum capacity and prize label (virtual only).
- Join using a saved team.
- Prevent duplicate participation when the contest rules disallow it.
- No cash, wallet or payout functionality in MVP.

### Scoring and leaderboard
- Admin or seed job adds player performance events.
- Backend calculates points using a versioned scoring configuration.
- Captain and vice-captain multipliers are applied server-side.
- Contest leaderboard sorts by points and applies deterministic tie-breaking.
- Recalculation is auditable.

## 5. Non-functional requirements

- Validate all client input on the server.
- Use database transactions for team saves and contest joins.
- Store timestamps in UTC and display local time in the app.
- Use pagination for list endpoints.
- Protect admin routes with role-based authorization.
- Avoid trusting client-submitted points, credits, contest capacity or match status.
- Add structured logs and centralized error handling.
- Provide accessible contrast, scalable text and loading/error/empty states.

## 6. MVP acceptance criteria

- A user can register and sign in.
- Home shows seeded matches.
- A user can open a match and see its players.
- Invalid teams cannot be saved, even if the API is called directly.
- A valid 11-player team can be saved with one captain and one vice-captain.
- A saved team can join an eligible virtual contest.
- Seeded player performances produce correct points.
- Leaderboard displays consistent rankings.
- Admin can create and update demo match data.
