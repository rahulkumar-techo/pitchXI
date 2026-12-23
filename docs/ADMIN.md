# Admin Dashboard Requirements

## 1. Purpose

The admin dashboard manages demo cricket data and supports testing the full fantasy workflow.

## 2. Roles

- `ADMIN`: manage matches, players, contests and mock performance.
- `SUPER_ADMIN`: manage admin access and global settings (optional).
- `USER`: no admin access.

## 3. Screens

### Overview
- Total users
- Upcoming / live / completed matches
- Active virtual contests
- Recent admin activity

### Match management
- Create and edit match.
- Set teams, venue, start time and status.
- Prevent invalid status transitions.
- Lock match-related fantasy actions at start time.

### Player management
- Add and edit players.
- Assign real-world team and role.
- Set credits and availability.
- Validate player belongs to the selected match.

### Contest management
- Create virtual contest.
- Set virtual entry points and participant capacity.
- Open, lock or complete contest.
- View participants.

### Performance and scoring
- Enter mock player statistics.
- Preview score impact.
- Trigger recalculation.
- Review scoring version and audit history.

## 4. Security requirements

- Admin APIs must enforce roles on the server.
- Do not rely on hidden UI buttons for authorization.
- Record admin ID, action, target and timestamp.
- Require confirmation for destructive actions.
- Protect scoring changes and recalculation endpoints.
