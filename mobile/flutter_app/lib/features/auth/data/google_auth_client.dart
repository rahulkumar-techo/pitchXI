import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

class GoogleCredentials {
  const GoogleCredentials({this.idToken, this.accessToken});

  final String? idToken;
  final String? accessToken;
}

class GoogleAuthClient {
  bool _initialized = false;
  String? _serverClientId;

  Future<GoogleCredentials?> requestGoogleCredentials({String? serverClientId}) async {
    final trimmedServerId = serverClientId?.trim();
    final effectiveServerId = (trimmedServerId != null && trimmedServerId.isNotEmpty) ? trimmedServerId : null;

    if (!_initialized) {
      await GoogleSignIn.instance.initialize(serverClientId: effectiveServerId);
      _initialized = true;
      _serverClientId = effectiveServerId;
    }

    try {
      // Credential Manager authenticate() returns an idToken when a Web serverClientId is configured;
      // otherwise AuthorizationClient uses the Android OAuth client ID (package + SHA-1) to obtain an accessToken.
      if (_serverClientId != null && _serverClientId!.isNotEmpty) {
        final account = await GoogleSignIn.instance.authenticate(scopeHint: const ['email', 'profile']);
        final idToken = account.authentication.idToken;
        final authz = await account.authorizationClient.authorizationForScopes(const ['email', 'profile']);
        if (idToken == null && authz == null) {
          throw Exception('Google did not return an authentication token.');
        }
        return GoogleCredentials(idToken: idToken, accessToken: authz?.accessToken);
      }

      final authz = await GoogleSignIn.instance.authorizationClient.authorizeScopes(
        const ['openid', 'email', 'profile'],
      );
      return GoogleCredentials(accessToken: authz.accessToken);
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) {
        return null;
      }
      throw Exception(e.description ?? 'Google Sign-In failed (${e.code.name}).');
    }
  }

  Future<void> signOut() async {
    if (!_initialized) return;
    try {
      await GoogleSignIn.instance.signOut();
    } catch (_) {}
  }
}

final googleAuthClientProvider = Provider<GoogleAuthClient>((_) => GoogleAuthClient());
