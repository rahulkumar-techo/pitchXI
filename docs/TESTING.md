# Testing Strategy

## 1. Backend tests

### Unit tests
- Password hashing and token validation.
- Team composition validator.
- Credit total calculation.
- Captain and vice-captain multiplier.
- Scoring rule calculations.
- Leaderboard tie-breaking.

### Integration tests
- Register and login.
- Match and player retrieval.
- Save valid team.
- Reject invalid team.
- Reject team update after match lock.
- Join contest successfully.
- Reject wrong-match team.
- Reject duplicate entry.
- Prevent contest capacity overflow under concurrent requests.
- Recalculate points idempotently.

Use a dedicated test database and reset it between test suites.

## 2. Flutter tests

- Widget tests for match cards and player rows.
- Team selection counter and remaining credits.
- Role filters.
- Captain/vice-captain selection.
- Loading, empty and error states.
- Theme switching.
- Navigation guards.

## 3. End-to-end scenarios

1. Register a new user.
2. Browse an upcoming seeded match.
3. Select a valid 11-player team.
4. Assign captain and vice-captain.
5. Save the team.
6. Join a virtual contest.
7. Admin adds player performance.
8. Recalculate scores.
9. User sees updated points and leaderboard.

## 4. Quality gates

- Formatting and linting pass.
- Unit and integration tests pass.
- No secrets committed.
- API validation covers every write endpoint.
- Critical flows tested on a physical Android device.
- App handles offline and server-error states gracefully.
