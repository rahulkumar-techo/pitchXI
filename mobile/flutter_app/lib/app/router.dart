import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../features/auth/data/auth_provider.dart';
import '../features/auth/presentation/auth_screens.dart';
import '../features/auth/presentation/splash_screen.dart';
import '../features/contests/presentation/contests_screen.dart';
import '../features/groups/presentation/group_detail_screen.dart';
import '../features/groups/presentation/groups_screen.dart';
import '../features/home/presentation/home_screen.dart';
import '../features/leaderboard/presentation/leaderboard_screen.dart';
import '../features/matches/presentation/match_detail_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../features/teams/presentation/my_teams_screen.dart';
import '../features/teams/presentation/player_selection_screen.dart';
import '../features/teams/presentation/team_preview_screen.dart';
import '../features/wallet/presentation/wallet_screen.dart';
import 'theme/app_theme.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final auth = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final path = state.uri.path;
      final isPublic = path == '/splash' || path == '/login' || path == '/register';

      if (!auth.isAuthenticated && !isPublic) {
        return '/login';
      }
      if (auth.isAuthenticated && (path == '/login' || path == '/register' || path == '/splash')) {
        return '/home';
      }
      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/login', builder: (_, _) => const AuthScreen(isRegister: false)),
      GoRoute(path: '/register', builder: (_, _) => const AuthScreen(isRegister: true)),
      StatefulShellRoute.indexedStack(
        builder: (_, _, navigationShell) => _MainNavShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/my-teams', builder: (_, _) => const MyTeamsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/groups', builder: (_, _) => const GroupsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/contests', builder: (_, _) => const ContestsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen())]),
        ],
      ),
      GoRoute(
        path: '/wallet',
        builder: (_, _) => const WalletScreen(),
      ),
      GoRoute(
        path: '/groups/:groupId',
        builder: (_, state) => GroupDetailScreen(groupId: state.pathParameters['groupId']!),
      ),
      GoRoute(
        path: '/matches/:matchId',
        builder: (_, state) => MatchDetailScreen(matchId: state.pathParameters['matchId']!),
      ),
      GoRoute(
        path: '/matches/:matchId/create-team',
        builder: (_, state) => PlayerSelectionScreen(matchId: state.pathParameters['matchId']!),
      ),
      GoRoute(
        path: '/teams/:teamId',
        builder: (_, state) => TeamPreviewScreen(teamId: state.pathParameters['teamId']!),
      ),
      GoRoute(
        path: '/contests/:contestId',
        builder: (_, state) => ContestsScreen(contestId: state.pathParameters['contestId']!),
      ),
      GoRoute(
        path: '/contests/:contestId/leaderboard',
        builder: (_, state) => LeaderboardScreen(contestId: state.pathParameters['contestId']!),
      ),
    ],
  );
});

class _MainNavShell extends StatelessWidget {
  const _MainNavShell({required this.navigationShell});
  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: NavigationBar(
        backgroundColor: c.surface,
        indicatorColor: c.brandGreenSoft,
        selectedIndex: navigationShell.currentIndex,
        onDestinationSelected: (idx) => navigationShell.goBranch(idx, initialLocation: idx == navigationShell.currentIndex),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.groups_outlined), selectedIcon: Icon(Icons.groups_rounded), label: 'Teams'),
          NavigationDestination(icon: Icon(Icons.diversity_3_outlined), selectedIcon: Icon(Icons.diversity_3_rounded), label: 'Groups'),
          NavigationDestination(icon: Icon(Icons.emoji_events_outlined), selectedIcon: Icon(Icons.emoji_events_rounded), label: 'Contests'),
          NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Profile'),
        ],
      ),
    );
  }
}
