# Flutter Mobile App Guide

## 1. Recommended packages

Choose stable versions compatible with the installed Flutter SDK and pin them in `pubspec.lock`.

| Purpose | Package |
|---|---|
| State management | `flutter_riverpod` |
| Navigation | `go_router` |
| HTTP | `dio` |
| Secure token storage | `flutter_secure_storage` |
| JSON models | `freezed` + `json_serializable` |
| Image caching | `cached_network_image` |
| SVG assets | `flutter_svg` |
| Date formatting | `intl` |

Avoid adding packages unless a clear feature requires them.

## 2. Suggested structure

```text
lib/
├── app/
│   ├── app.dart
│   ├── router.dart
│   └── theme/
├── core/
│   ├── network/
│   ├── storage/
│   ├── errors/
│   ├── constants/
│   └── widgets/
├── features/
│   ├── auth/
│   │   ├── data/
│   │   ├── domain/
│   │   └── presentation/
│   ├── home/
│   ├── matches/
│   ├── players/
│   ├── teams/
│   ├── contests/
│   ├── leaderboard/
│   └── profile/
└── main.dart
```

Use feature-first organization. Keep API DTOs and repositories out of UI widgets.

## 3. State management

Use Riverpod providers for:
- Auth state and current user.
- Match list and match details.
- Player list by match and role.
- Draft fantasy team selection.
- Saved teams.
- Contest list and join state.
- Leaderboard data.

Keep temporary player selection in local feature state until the user saves the team. The server remains the final authority.

## 4. Networking

Create one Dio client with:
- Base URL from build configuration.
- Connection and receive timeouts.
- Access-token interceptor.
- Refresh-token handling with single-flight refresh to avoid parallel refresh races.
- Consistent API error mapping.
- Request IDs for debugging.

Do not hardcode production API URLs in source code.

## 5. Routes

Suggested routes:
- `/splash`
- `/login`
- `/register`
- `/home`
- `/matches/:matchId`
- `/matches/:matchId/create-team`
- `/teams/:teamId`
- `/contests/:contestId`
- `/contests/:contestId/leaderboard`
- `/profile`

Guard authenticated routes based on auth state.

## 6. Team-builder client behaviour

- Load match players from API.
- Filter by role.
- Show selected players and remaining credits.
- Update local selection optimistically.
- Display validation feedback as the user selects.
- Submit player IDs and captain/vice-captain IDs to the API.
- Handle server validation errors without losing the draft.

## 7. Responsive and accessible UI

- Test small Android phones and larger screens.
- Use `SafeArea` and scrollable layouts.
- Avoid fixed heights for text-heavy content.
- Support text scaling.
- Give icons semantic labels.
- Maintain sufficient contrast in both themes.
- Use skeletons or progress indicators during network calls.
- Provide retry actions for network failures.

## 8. Flutter build configuration

Use separate development and production configuration:
- `--dart-define=API_BASE_URL=...`
- Never put private server secrets in the Flutter app.
- Android emulator commonly reaches a host machine using `10.0.2.2`; a physical device needs a reachable LAN or deployed API address.
