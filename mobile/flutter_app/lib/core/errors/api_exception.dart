class ApiException implements Exception {
  ApiException({
    required this.message,
    this.code = 'API_ERROR',
    this.statusCode,
  });

  final String message;
  final String code;
  final int? statusCode;

  @override
  String toString() => message;
}
