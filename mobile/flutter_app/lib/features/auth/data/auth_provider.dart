import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/constants/api_config.dart';
import '../../../core/providers/core_providers.dart';
import '../../shared/domain/models.dart';
import 'google_auth_client.dart';

class AuthState {
  const AuthState({
    this.user,
    this.isInitialized = false,
    this.isLoading = false,
    this.errorMessage,
  });

  final AuthUser? user;
  final bool isInitialized;
  final bool isLoading;
  final String? errorMessage;

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    AuthUser? user,
    bool clearUser = false,
    bool? isInitialized,
    bool? isLoading,
    String? errorMessage,
    bool clearError = false,
  }) {
    return AuthState(
      user: clearUser ? null : (user ?? this.user),
      isInitialized: isInitialized ?? this.isInitialized,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier(this._ref) : super(const AuthState());

  final Ref _ref;

  Future<void> restoreSession() async {
    final token = await _ref.read(tokenStorageProvider).getAccessToken();
    if (token == null || token.isEmpty) {
      state = state.copyWith(isInitialized: true, clearUser: true);
      return;
    }

    try {
      final data = await _ref.read(apiClientProvider).get('/users/me') as Map<String, dynamic>;
      state = state.copyWith(user: AuthUser.fromJson(data), isInitialized: true, clearError: true);
    } catch (_) {
      await _ref.read(tokenStorageProvider).clear();
      state = state.copyWith(isInitialized: true, clearUser: true);
    }
  }

  Future<void> refreshUser() async {
    try {
      final data = await _ref.read(apiClientProvider).get('/users/me') as Map<String, dynamic>;
      state = state.copyWith(user: AuthUser.fromJson(data));
    } catch (_) {}
  }

  Future<bool> login({required String email, required String password}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final data = await _ref.read(apiClientProvider).post(
        '/auth/login',
        data: {'email': email.trim(), 'password': password},
      ) as Map<String, dynamic>;
      await _ref.read(tokenStorageProvider).saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = state.copyWith(
        user: AuthUser.fromJson(data['user'] as Map<String, dynamic>),
        isLoading: false,
        isInitialized: true,
      );
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
      return false;
    }
  }

  Future<bool> register({required String name, required String email, required String password}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final data = await _ref.read(apiClientProvider).post(
        '/auth/register',
        data: {'name': name.trim(), 'email': email.trim(), 'password': password},
      ) as Map<String, dynamic>;
      await _ref.read(tokenStorageProvider).saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = state.copyWith(
        user: AuthUser.fromJson(data['user'] as Map<String, dynamic>),
        isLoading: false,
        isInitialized: true,
      );
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
      return false;
    }
  }

  Future<bool> signInWithGoogle() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      var serverClientId = ApiConfig.googleServerClientId;
      if (serverClientId.isEmpty) {
        try {
          final cfg = await _ref.read(apiClientProvider).get('/auth/providers') as Map<String, dynamic>;
          serverClientId = (cfg['googleServerClientId'] as String?) ?? '';
        } catch (_) {}
      }

      final creds = await _ref.read(googleAuthClientProvider).requestGoogleCredentials(
            serverClientId: serverClientId,
          );
      if (creds == null) {
        state = state.copyWith(isLoading: false);
        return false;
      }

      final data = await _ref.read(apiClientProvider).post(
        '/auth/google',
        data: {
          if (creds.idToken != null) 'idToken': creds.idToken,
          if (creds.accessToken != null) 'accessToken': creds.accessToken,
        },
      ) as Map<String, dynamic>;
      await _ref.read(tokenStorageProvider).saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = state.copyWith(
        user: AuthUser.fromJson(data['user'] as Map<String, dynamic>),
        isLoading: false,
        isInitialized: true,
      );
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
      return false;
    }
  }

  Future<void> updateDisplayName(String name) async {
    final data = await _ref.read(apiClientProvider).patch('/users/me', data: {'name': name}) as Map<String, dynamic>;
    state = state.copyWith(user: AuthUser.fromJson(data));
  }

  Future<void> logout() async {
    try {
      final refresh = await _ref.read(tokenStorageProvider).getRefreshToken();
      await _ref.read(apiClientProvider).post('/auth/logout', data: {'refreshToken': refresh});
    } catch (_) {}
    await _ref.read(googleAuthClientProvider).signOut();
    await _ref.read(tokenStorageProvider).clear();
    state = state.copyWith(clearUser: true, clearError: true);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) => AuthNotifier(ref));
