import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pitchxi_app/app/app.dart';
import 'package:pitchxi_app/app/theme/app_theme.dart';
import 'package:pitchxi_app/core/constants/countries.dart';
import 'package:pitchxi_app/core/network/api_client.dart';
import 'package:pitchxi_app/core/providers/core_providers.dart';
import 'package:pitchxi_app/core/storage/token_storage.dart';
import 'package:pitchxi_app/core/widgets/country_flag_badge.dart';
import 'package:pitchxi_app/core/widgets/pitchxi_logo.dart';
import 'package:pitchxi_app/core/widgets/player_avatar.dart';
import 'package:pitchxi_app/core/widgets/state_views.dart';
import 'package:pitchxi_app/features/auth/data/auth_provider.dart';
import 'package:pitchxi_app/features/auth/data/google_auth_client.dart';
import 'package:pitchxi_app/features/auth/presentation/auth_screens.dart';
import 'package:pitchxi_app/features/contests/data/contests_provider.dart';
import 'package:pitchxi_app/features/groups/data/groups_provider.dart';
import 'package:pitchxi_app/features/groups/presentation/group_detail_screen.dart';
import 'package:pitchxi_app/features/groups/presentation/groups_screen.dart';
import 'package:pitchxi_app/features/home/presentation/home_screen.dart';
import 'package:pitchxi_app/features/matches/data/matches_provider.dart';
import 'package:pitchxi_app/features/profile/presentation/profile_screen.dart';
import 'package:pitchxi_app/features/shared/domain/models.dart';
import 'package:pitchxi_app/features/teams/data/team_builder_provider.dart';
import 'package:pitchxi_app/features/teams/presentation/captain_selection_screen.dart';
import 'package:pitchxi_app/features/teams/presentation/player_selection_screen.dart';

final _testMatches = [
  CricketMatch(
    id: 'm-test-1',
    title: 'Test Fixture',
    teamAName: 'Side Alpha',
    teamBName: 'Side Beta',
    teamACode: 'ALP',
    teamBCode: 'BET',
    venue: 'Test Ground',
    startsAt: DateTime.now().add(const Duration(hours: 2)),
    status: MatchStatus.upcoming,
    contestCount: 1,
  ),
];

final _testSquad = List.generate(11, (i) {
  final role = i == 0
      ? PlayerRole.wk
      : i < 5
          ? PlayerRole.bat
          : i < 7
              ? PlayerRole.ar
              : PlayerRole.bowl;
  return CricketPlayer(
    id: 'pl-$i',
    matchId: 'm-test-1',
    realTeamCode: i.isEven ? 'ALP' : 'BET',
    name: 'Player $i',
    role: role,
    credits: 8.5,
    isAvailable: true,
  );
});

void main() {
  testWidgets('HomeScreen renders fetched matches and toggles status filters', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          matchesProvider(MatchStatus.upcoming).overrideWith((_) async => _testMatches),
          matchesProvider(MatchStatus.live).overrideWith((_) async => const []),
        ],
        child: MaterialApp(
          darkTheme: AppTheme.build(Brightness.dark),
          themeMode: ThemeMode.dark,
          home: const HomeScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Side Alpha'), findsOneWidget);
    expect(find.text('Side Beta'), findsOneWidget);

    await tester.tap(find.text('Live'));
    await tester.pumpAndSettle();
    expect(find.text('No live matches'), findsOneWidget);
  });

  testWidgets('PlayerSelectionScreen tracks player counter, credits, and role filters', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          matchPlayersProvider('m-test-1').overrideWith((_) async => _testSquad),
        ],
        child: MaterialApp(
          darkTheme: AppTheme.build(Brightness.dark),
          themeMode: ThemeMode.dark,
          home: const PlayerSelectionScreen(matchId: 'm-test-1'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('0 / 11'), findsOneWidget);
    expect(find.text('100.0'), findsOneWidget);

    await tester.tap(find.text('Player 0'));
    await tester.pumpAndSettle();
    expect(find.text('1 / 11'), findsOneWidget);
    expect(find.text('91.5'), findsOneWidget);

    await tester.tap(find.text('BAT (0)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Player 1'));
    await tester.pumpAndSettle();
    expect(find.text('2 / 11'), findsOneWidget);
    expect(find.text('83.0'), findsOneWidget);
  });

  testWidgets('CaptainSelectionScreen enforces distinct C and VC selection', (tester) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    final notifier = container.read(draftTeamProvider.notifier);
    notifier.initMatch('m-test-1');
    for (final p in _testSquad) {
      notifier.togglePlayer(p);
    }

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          darkTheme: AppTheme.build(Brightness.dark),
          themeMode: ThemeMode.dark,
          home: const CaptainSelectionScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('C 2×').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('VC 1.5×').first);
    await tester.pumpAndSettle();

    final state = container.read(draftTeamProvider);
    expect(state.captainId, isNull);
    expect(state.viceCaptainId, isNotNull);
  });

  testWidgets('ProfileScreen toggles Dark/Light theme mode and renders API scoring rules', (tester) async {
    final container = ProviderContainer(
      overrides: [
        activeScoringRulesProvider.overrideWith(
          (_) async => const ScoringRulesSnapshot(
            version: 'v1.0',
            run: 1,
            fourBonus: 1,
            sixBonus: 2,
            wicket: 25,
            catchPts: 8,
            stumping: 12,
            runOut: 12,
            captainMultiplier: 2.0,
            viceCaptainMultiplier: 1.5,
          ),
        ),
      ],
    );
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: Consumer(
          builder: (_, ref, _) => MaterialApp(
            theme: AppTheme.build(Brightness.light),
            darkTheme: AppTheme.build(Brightness.dark),
            themeMode: ref.watch(themeModeProvider),
            home: const ProfileScreen(),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Wicket +25'), findsOneWidget);
    expect(container.read(themeModeProvider), ThemeMode.light);
    await tester.tap(find.byType(SwitchListTile));
    await tester.pumpAndSettle();
    expect(container.read(themeModeProvider), ThemeMode.dark);
  });

  testWidgets('StateViews render empty and error retry states cleanly', (tester) async {
    var retried = false;
    await tester.pumpWidget(
      MaterialApp(
        darkTheme: AppTheme.build(Brightness.dark),
        themeMode: ThemeMode.dark,
        home: Scaffold(
          body: ErrorRetryView(
            message: 'Connection refused',
            onRetry: () => retried = true,
          ),
        ),
      ),
    );

    expect(find.text('Connection refused'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    expect(retried, isTrue);
  });

  testWidgets('GroupsScreen displays groups and invite code and CountryCatalog resolves flags', (tester) async {
    expect(CountryCatalog.all.length, greaterThan(180));
    expect(CountryCatalog.resolve('IND')?.name, 'India');

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          myGroupsProvider.overrideWith(
            (_) async => const [
              FantasyGroupSummary(
                id: 'g1',
                name: 'Office XI',
                description: 'Matchday group',
                inviteCode: 'AB12CD34',
                maxMembers: 20,
                memberCount: 4,
                contestCount: 1,
                myRole: 'OWNER',
                ownerName: 'Rahul',
              ),
            ],
          ),
        ],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          themeMode: ThemeMode.light,
          home: const GroupsScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Office XI'), findsOneWidget);
    expect(find.text('AB12CD34'), findsOneWidget);

    // Open Create Fantasy Group bottom sheet, interact, cancel, and settle exit animation
    await tester.tap(find.byTooltip('Create group'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.text('Create Fantasy Group'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Sunday XI');
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(find.text('Create Fantasy Group'), findsNothing);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.build(Brightness.light),
        home: const Scaffold(
          body: Row(
            children: [
              PlayerAvatar(name: 'Virat Kohli', teamCode: 'IND'),
              CountryFlagChip(codeOrIso: 'IND'),
            ],
          ),
        ),
      ),
    );
    expect(find.text('India'), findsOneWidget);
    expect(find.text('VK'), findsOneWidget);
  });

  testWidgets('GroupDetailScreen opens private contest creation as bottom sheet on compact phone', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          groupDetailProvider('g1').overrideWith(
            (_) async => const FantasyGroupDetail(
              id: 'g1',
              name: 'Office XI',
              description: 'Private group',
              inviteCode: 'AB12CD34',
              maxMembers: 20,
              myRole: 'OWNER',
              members: [GroupMemberRow(id: 'm1', userId: 'u1', name: 'Rahul', role: 'OWNER')],
              contests: [],
            ),
          ),
          matchesProvider(MatchStatus.upcoming).overrideWith((_) async => _testMatches),
        ],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          home: const GroupDetailScreen(groupId: 'g1'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('New Contest'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.text('New Private Contest'), findsOneWidget);
    expect(find.text('ALP vs BET'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(find.text('New Private Contest'), findsNothing);
  });

  testWidgets('ProfileScreen opens sign-out confirmation as bottom sheet on compact phone', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          activeScoringRulesProvider.overrideWith(
            (_) async => const ScoringRulesSnapshot(
              version: 'v1.0',
              run: 1,
              fourBonus: 1,
              sixBonus: 2,
              wicket: 25,
              catchPts: 8,
              stumping: 12,
              runOut: 12,
              captainMultiplier: 2.0,
              viceCaptainMultiplier: 1.5,
            ),
          ),
        ],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          home: const ProfileScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(find.text('Sign Out'), 200);
    await tester.tap(find.text('Sign Out'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.text('Sign out of PitchXI?'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(find.text('Sign out of PitchXI?'), findsNothing);
  });

  testWidgets('AuthScreen opens server endpoint settings as bottom sheet on compact phone', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [authProvider.overrideWith((ref) => AuthNotifier(ref))],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          home: const AuthScreen(isRegister: false),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Configure development API URL'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.text('Development API Endpoint'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(find.text('Development API Endpoint'), findsNothing);
  });

  testWidgets('PitchXiApp opens SplashScreen with Create Account and Sign In CTAs', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith((ref) => AuthNotifier(ref)),
        ],
        child: const PitchXiApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(PitchXiLogo), findsOneWidget);
    expect(find.byType(PitchXiMark), findsNWidgets(2));
    expect(find.text('FANTASY CRICKET ARENA'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
  });

  testWidgets('AuthScreen supports explicit email entry and Google social sign-in', (tester) async {
    final fakeStorage = _InMemoryTokenStorage();
    final fakeApi = _FakeAuthApiClient(tokenStorage: fakeStorage);
    final fakeGoogle = _FakeGoogleAuthClient();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          tokenStorageProvider.overrideWithValue(fakeStorage),
          apiClientProvider.overrideWithValue(fakeApi),
          authProvider.overrideWith((ref) => AuthNotifier(ref)),
          googleAuthClientProvider.overrideWithValue(fakeGoogle),
        ],
        child: MaterialApp(
          theme: AppTheme.build(Brightness.light),
          home: const AuthScreen(isRegister: false),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Email Address'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);

    await tester.enterText(find.byType(TextFormField).first, 'user@pitchxi.app');
    expect(find.text('user@pitchxi.app'), findsOneWidget);

    // First tap simulates Google dialog cancel; no error banner shown
    await tester.tap(find.text('Continue with Google'));
    await tester.pumpAndSettle();
    expect(fakeGoogle.calls, 1);

    // Direct AuthNotifier verification with non-null Google accessToken
    fakeGoogle.nextCredentials = const GoogleCredentials(accessToken: 'google-access-token-123');
    final container = ProviderScope.containerOf(tester.element(find.byType(AuthScreen)));
    final signedIn = await container.read(authProvider.notifier).signInWithGoogle();
    expect(signedIn, isTrue);
    final authState = container.read(authProvider);
    expect(authState.user?.email, 'rahul@gmail.com');
    expect(authState.user?.authProvider, 'GOOGLE');
    expect(await fakeStorage.getAccessToken(), 'jwt-access-1');
  });
}

class _InMemoryTokenStorage extends TokenStorage {
  String? _access;
  String? _refresh;

  @override
  Future<void> saveTokens({required String accessToken, required String refreshToken}) async {
    _access = accessToken;
    _refresh = refreshToken;
  }

  @override
  Future<String?> getAccessToken() async => _access;

  @override
  Future<String?> getRefreshToken() async => _refresh;

  @override
  Future<void> clear() async {
    _access = null;
    _refresh = null;
  }
}

class _FakeAuthApiClient extends ApiClient {
  _FakeAuthApiClient({required super.tokenStorage});

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    if (path == '/auth/providers') {
      return {'emailPasswordEnabled': true, 'googleEnabled': true, 'googleServerClientId': null};
    }
    return {};
  }

  @override
  Future<dynamic> post(String path, {Object? data}) async {
    if (path == '/auth/google') {
      return {
        'user': {
          'id': 'u-google-1',
          'name': 'Rahul',
          'email': 'rahul@gmail.com',
          'role': 'USER',
          'authProvider': 'GOOGLE',
          'virtualPoints': 1250,
        },
        'accessToken': 'jwt-access-1',
        'refreshToken': 'jwt-refresh-1',
      };
    }
    return {};
  }
}

class _FakeGoogleAuthClient extends GoogleAuthClient {
  int calls = 0;
  GoogleCredentials? nextCredentials;

  @override
  Future<GoogleCredentials?> requestGoogleCredentials({String? serverClientId}) async {
    calls += 1;
    return nextCredentials;
  }
}
