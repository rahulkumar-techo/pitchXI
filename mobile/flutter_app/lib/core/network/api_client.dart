import 'dart:async';
import 'package:dio/dio.dart';
import '../constants/api_config.dart';
import '../errors/api_exception.dart';
import '../storage/token_storage.dart';

class ApiClient {
  ApiClient({required this.tokenStorage, Dio? dio})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: ApiConfig.baseUrl,
                connectTimeout: const Duration(seconds: 8),
                receiveTimeout: const Duration(seconds: 12),
                headers: const {'Content-Type': 'application/json'},
              ),
            ) {
    _setupInterceptors();
  }

  final TokenStorage tokenStorage;
  final Dio _dio;
  Completer<String?>? _refreshLock;

  String get baseUrl => _dio.options.baseUrl;

  void setBaseUrl(String nextUrl) {
    _dio.options.baseUrl = nextUrl.trim();
  }

  void _setupInterceptors() {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await tokenStorage.getAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (err, handler) async {
          final isUnauthorized = err.response?.statusCode == 401;
          final isRefreshCall = err.requestOptions.path.contains('/auth/refresh');
          final alreadyRetried = err.requestOptions.extra['retried'] == true;

          if (!isUnauthorized || isRefreshCall || alreadyRetried) {
            handler.next(err);
            return;
          }

          final nextAccessToken = await _refreshSingleFlight();
          if (nextAccessToken == null) {
            handler.next(err);
            return;
          }

          final retryOptions = err.requestOptions;
          retryOptions.extra['retried'] = true;
          retryOptions.headers['Authorization'] = 'Bearer $nextAccessToken';
          try {
            final response = await _dio.fetch(retryOptions);
            handler.resolve(response);
          } on DioException catch (retryErr) {
            handler.next(retryErr);
          }
        },
      ),
    );
  }

  // Ensures parallel 401 requests wait on one refresh call rather than revoking tokens in a race
  Future<String?> _refreshSingleFlight() async {
    if (_refreshLock != null) {
      return _refreshLock!.future;
    }

    _refreshLock = Completer<String?>();
    try {
      final refreshToken = await tokenStorage.getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        _refreshLock!.complete(null);
        return null;
      }

      final res = await _dio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );
      final data = res.data?['data'] as Map<String, dynamic>?;
      final newAccess = data?['accessToken'] as String?;
      final newRefresh = data?['refreshToken'] as String?;

      if (newAccess == null || newRefresh == null) {
        await tokenStorage.clear();
        _refreshLock!.complete(null);
        return null;
      }

      await tokenStorage.saveTokens(accessToken: newAccess, refreshToken: newRefresh);
      _refreshLock!.complete(newAccess);
      return newAccess;
    } catch (_) {
      await tokenStorage.clear();
      _refreshLock!.complete(null);
      return null;
    } finally {
      _refreshLock = null;
    }
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    return _unwrap(() => _dio.get<Map<String, dynamic>>(path, queryParameters: query));
  }

  Future<dynamic> post(String path, {Object? data}) async {
    return _unwrap(() => _dio.post<Map<String, dynamic>>(path, data: data));
  }

  Future<dynamic> patch(String path, {Object? data}) async {
    return _unwrap(() => _dio.patch<Map<String, dynamic>>(path, data: data));
  }

  Future<dynamic> _unwrap(Future<Response<Map<String, dynamic>>> Function() call) async {
    try {
      final response = await call();
      final body = response.data;
      if (body == null || body['success'] != true) {
        final err = body?['error'] as Map<String, dynamic>?;
        throw ApiException(
          message: err?['message'] as String? ?? 'Unexpected server response',
          code: err?['code'] as String? ?? 'API_ERROR',
          statusCode: response.statusCode,
        );
      }
      return body['data'];
    } on DioException catch (e) {
      final errBody = e.response?.data;
      if (errBody is Map<String, dynamic> && errBody['error'] is Map<String, dynamic>) {
        final errorMap = errBody['error'] as Map<String, dynamic>;
        throw ApiException(
          message: errorMap['message'] as String? ?? 'Request failed',
          code: errorMap['code'] as String? ?? 'HTTP_ERROR',
          statusCode: e.response?.statusCode,
        );
      }
      throw ApiException(
        message: 'Could not reach PitchXI server at ${_dio.options.baseUrl}. Check server/URL or use Offline Demo.',
        code: 'NETWORK_ERROR',
        statusCode: e.response?.statusCode,
      );
    }
  }
}
