# UI / UX Design Guide

## 1. Visual direction

Use a **hybrid theme**: dark sports surfaces for match and team-building experiences, with a clean light theme option for users who prefer it. Keep the same semantic colors in both themes.

### Suggested design tokens

| Token | Value | Usage |
|---|---|---|
| Brand green | `#18C78A` | Primary actions, positive states |
| Deep navy | `#101722` | Dark theme background |
| Elevated navy | `#172435` | Dark cards and panels |
| Gold | `#FFB547` | Captain, highlights, achievements |
| Light background | `#F5F7FA` | Light theme background |
| Light surface | `#FFFFFF` | Light cards |
| Primary text | `#17202B` | Light theme text |
| Muted text | `#8491A3` | Secondary labels |
| Danger | `#E65353` | Errors and destructive actions |

Use semantic tokens (`background`, `surface`, `textPrimary`, `textMuted`, `success`, `warning`, `danger`) rather than hardcoding colors in widgets.

## 2. Typography and spacing

- Use one legible sans-serif family throughout.
- Use a clear type scale: 12, 14, 16, 20, 24, 28, 32.
- Base spacing unit: 4 px.
- Common spacing: 8, 12, 16, 20, 24, 32.
- Card radius: 16–20 px.
- Buttons: 48–54 px high with clear pressed, disabled and loading states.

## 3. Navigation

Recommended bottom navigation:
1. Home
2. My Teams
3. Contests
4. Profile

Keep match-specific navigation inside the match flow rather than adding too many bottom tabs.

## 4. Required screens

### Splash / onboarding
- Original app logo and brand line.
- Short value proposition.
- Continue to login/register.

### Authentication
- Email and password fields.
- Password visibility toggle.
- Inline validation and clear error feedback.
- Loading state on submit.

### Home
- Greeting and profile shortcut.
- Upcoming / Live / Completed match filters.
- Match cards with team identities, countdown and status.
- Empty state when no matches are available.
- Skeleton loading while data loads.

### Match details
- Team names, match title, venue and start time.
- Countdown and match status.
- Tabs for Players, My Teams and Contests.
- Clear call-to-action to create a team.

### Player selection
- Match summary and team-selection progress.
- Role tabs: WK, BAT, AR, BOWL.
- Player rows/cards with name, real-world team, role, credits and selection affordance.
- Sticky footer with selected count, credits left and Continue button.
- Explain validation errors near the relevant controls.

### Captain / vice-captain
- List selected players.
- Captain and vice-captain selection with clear 2x / 1.5x indicators.
- Prevent the same player from being selected for both roles.

### Team preview
- Stylized cricket ground.
- Player avatars or initials positioned by role.
- Captain and vice-captain badges.
- Provide an accessible list alternative for screen readers.

### Contests
- Contest cards with virtual entry points, capacity, joined count and contest type.
- Filter by contest category.
- Explain that points are virtual and have no cash value.

### Leaderboard
- Rank, display name, fantasy points and team label.
- Highlight the current user's row.
- Show updated timestamp and loading state.

### Profile
- User details, edit profile, theme selection, help, logout.

## 5. Motion and interaction

- Use subtle transitions (150–250 ms) for tabs, cards and selection.
- Animate selected-player count and remaining credits.
- Use a short confirmation animation when a team is saved.
- Avoid excessive gradients, glow effects and continuous animation.
- Respect reduced-motion preferences.

## 6. UI quality checklist

- [ ] Consistent spacing and typography.
- [ ] Light and dark themes both tested.
- [ ] All screens have loading, error, empty and success states.
- [ ] Buttons have disabled and loading states.
- [ ] No overflow on small Android devices.
- [ ] Text scaling and screen-reader labels work.
- [ ] Team selection is usable one-handed.
- [ ] No critical information relies on color alone.
