import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/providers/core_providers.dart';
import '../../auth/data/auth_provider.dart';
import '../../shared/domain/models.dart';

final walletOverviewProvider = FutureProvider<WalletOverview>((ref) async {
  final data = await ref.read(apiClientProvider).get('/payments/wallet') as Map<String, dynamic>;
  return WalletOverview.fromJson(data);
});

Future<RazorpayOrderPayload> createRazorpayOrderAction(WidgetRef ref, int amountInr) async {
  final data = await ref.read(apiClientProvider).post(
    '/payments/razorpay/order',
    data: {'amountInr': amountInr},
  ) as Map<String, dynamic>;
  return RazorpayOrderPayload.fromJson(data);
}

Future<int> verifyRazorpayPaymentAction(
  WidgetRef ref, {
  required String orderId,
  required String paymentId,
  required String signature,
}) async {
  final data = await ref.read(apiClientProvider).post(
    '/payments/razorpay/verify',
    data: {
      'razorpayOrderId': orderId,
      'razorpayPaymentId': paymentId,
      'razorpaySignature': signature,
    },
  ) as Map<String, dynamic>;
  await ref.read(authProvider.notifier).refreshUser();
  ref.invalidate(walletOverviewProvider);
  return (data['balance'] as num).toInt();
}

Future<({bool settled, String status, int balance})> reconcileRazorpayOrderAction(WidgetRef ref, String orderId) async {
  final data = await ref.read(apiClientProvider).post('/payments/razorpay/reconcile/$orderId') as Map<String, dynamic>;
  await ref.read(authProvider.notifier).refreshUser();
  ref.invalidate(walletOverviewProvider);
  return (
    settled: data['settled'] as bool,
    status: data['status'] as String,
    balance: (data['balance'] as num).toInt(),
  );
}
