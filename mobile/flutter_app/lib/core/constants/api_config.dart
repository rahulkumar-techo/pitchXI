class ApiConfig {
  // Pass --dart-define=API_BASE_URL=http://... at build/run time
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  // Optional Google Web Client ID for OpenID idToken verification on Android Credential Manager
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue: '',
  );
}
