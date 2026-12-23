# Fantasy Scoring Engine

## 1. Purpose

Calculate fantasy points on the backend from match performance data. The client must never calculate or submit authoritative scores.

## 2. Example demo scoring configuration

These values are illustrative and configurable. They are not official Dream11 scoring rules.

| Event | Demo points |
|---|---:|
| Run | +1 |
| Four bonus | +1 |
| Six bonus | +2 |
| Wicket | +25 |
| Catch | +8 |
| Stumping | +12 |
| Run out | +12 |

Add further rules only when required, such as strike-rate, economy-rate, maiden-over, dismissal type, milestone bonuses or negative points.

## 3. Formula

For each selected player:

`adjustedPoints = basePoints × captainMultiplier`

- Captain multiplier: `2.0`
- Vice-captain multiplier: `1.5`
- Other player multiplier: `1.0`

`fantasyTeamPoints = sum(adjustedPoints for all selected players)`

Use decimal-safe arithmetic or integer-scaled points. Define rounding rules centrally.

## 4. Processing pipeline

1. Admin submits a mock performance update or provider adapter receives an event.
2. Validate match and player association.
3. Store the performance snapshot/event with a unique source identifier.
4. Calculate base points using a specific scoring-rule version.
5. Find fantasy teams containing the player for that match.
6. Apply captain/vice-captain multiplier.
7. Update the point ledger and participant totals transactionally.
8. Refresh or invalidate leaderboard cache.
9. Notify connected clients if real-time updates are enabled.

## 5. Idempotency and corrections

- Each provider event should have a stable unique ID.
- Reprocessing the same event must not double-count points.
- Store scoring-rule version with calculated points.
- Corrections should trigger deterministic recalculation.
- Keep an audit trail of who changed mock performance or scoring configuration.
- Do not silently overwrite historical scoring rules.

## 6. Leaderboard ordering

Recommended deterministic order:
1. Total points descending.
2. Earlier contest join timestamp first, if the product defines this tie-breaker.
3. Stable participant ID as final deterministic fallback.

Clearly document the tie-breaker in the UI and API.

## 7. MVP simplification

For the portfolio demo, admin can enter aggregate player stats and click Recalculate. A background worker and live provider feed can be introduced later.
