import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/state_views.dart';
import '../../auth/data/auth_provider.dart';
import '../data/wallet_provider.dart';

class WalletScreen extends ConsumerStatefulWidget {
  const WalletScreen({super.key});

  @override
  ConsumerState<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends ConsumerState<WalletScreen> {
  final _amountCtrl = TextEditingController(text: '100');
  late final Razorpay _razorpay;
  bool _processing = false;

  @override
  void initState() {
    super.initState();
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _handlePaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _handlePaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _handleExternalWallet);
  }

  @override
  void dispose() {
    _razorpay.clear();
    _amountCtrl.dispose();
    super.dispose();
  }

  Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
    final orderId = response.orderId;
    final paymentId = response.paymentId;
    final signature = response.signature;
    if (orderId == null || paymentId == null || signature == null) {
      if (mounted) {
        setState(() => _processing = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Incomplete Razorpay callback payload.')),
        );
      }
      return;
    }

    try {
      final newBalance = await verifyRazorpayPaymentAction(
        ref,
        orderId: orderId,
        paymentId: paymentId,
        signature: signature,
      );
      if (mounted) {
        setState(() => _processing = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Payment verified. New balance: $newBalance credits.')),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _processing = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  void _handlePaymentError(PaymentFailureResponse response) {
    if (mounted) {
      setState(() => _processing = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(response.message ?? 'Razorpay checkout cancelled or failed.')),
      );
    }
  }

  void _handleExternalWallet(ExternalWalletResponse response) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('External wallet selected: ${response.walletName ?? ''}')),
      );
    }
  }

  Future<void> _startRazorpayCheckout() async {
    final amount = int.tryParse(_amountCtrl.text.trim()) ?? 0;
    if (amount < 10) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Minimum top-up amount is ₹10.')),
      );
      return;
    }

    setState(() => _processing = true);
    try {
      final order = await createRazorpayOrderAction(ref, amount);
      final user = ref.read(authProvider).user;

      _razorpay.open({
        'key': order.keyId,
        'amount': order.amountPaise,
        'currency': order.currency,
        'name': 'PitchXI Fantasy Cricket',
        'description': 'Wallet Top-up (${order.creditsAwarded} credits)',
        'order_id': order.orderId,
        'prefill': {
          if (user != null) 'email': user.email,
          if (user != null) 'name': user.name,
        },
      });
    } catch (e) {
      if (mounted) {
        setState(() => _processing = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final walletAsync = ref.watch(walletOverviewProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Wallet & Razorpay', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            tooltip: 'Refresh wallet',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(walletOverviewProvider),
          ),
        ],
      ),
      body: walletAsync.when(
        loading: () => const MatchListSkeleton(),
        error: (e, _) => ErrorRetryView(message: e.toString(), onRetry: () => ref.invalidate(walletOverviewProvider)),
        data: (wallet) => Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(18), border: Border.all(color: c.border)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('AVAILABLE BALANCE', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8, color: c.textMuted)),
                      const SizedBox(height: 6),
                      Text('${wallet.balance} Credits', style: AppTheme.tabularStyle.copyWith(fontSize: 30, fontWeight: FontWeight.w900, color: c.brandGreen)),
                      const SizedBox(height: 14),
                      if (!wallet.razorpayConfigured)
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(color: c.goldSoft, borderRadius: BorderRadius.circular(12)),
                          child: Text(
                            'Razorpay server keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in backend/.env yet.',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: c.gold),
                          ),
                        ),
                      const SizedBox(height: 14),
                      TextField(
                        controller: _amountCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Top-up Amount (INR)',
                          prefixText: '₹ ',
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        children: [50, 100, 250, 500].map((amt) => ActionChip(
                          label: Text('₹$amt'),
                          onPressed: () => setState(() => _amountCtrl.text = '$amt'),
                        )).toList(),
                      ),
                      const SizedBox(height: 14),
                      FilledButton.icon(
                        onPressed: _processing ? null : _startRazorpayCheckout,
                        icon: const Icon(Icons.payment_rounded, size: 18),
                        label: Text(_processing ? 'Opening Razorpay...' : 'Pay with Razorpay'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                const Text('Razorpay Orders', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                if (wallet.transactions.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                    child: Text('No Razorpay payment orders yet.', style: TextStyle(fontSize: 13, color: c.textMuted)),
                  )
                else
                  ...wallet.transactions.map((tx) => Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(tx.razorpayOrderId, style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w700, fontSize: 13)),
                                  Text(DateFormat('MMM d, jm').format(tx.createdAt.toLocal()), style: TextStyle(fontSize: 12, color: c.textMuted)),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text('₹${(tx.amountPaise / 100).toStringAsFixed(0)}', style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w800)),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(tx.status, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: tx.status == 'PAID' ? c.brandGreen : c.gold)),
                                    if (tx.status == 'CREATED') ...[
                                      const SizedBox(width: 6),
                                      InkWell(
                                        onTap: () async {
                                          try {
                                            final res = await reconcileRazorpayOrderAction(ref, tx.razorpayOrderId);
                                            if (context.mounted) {
                                              ScaffoldMessenger.of(context).showSnackBar(
                                                SnackBar(content: Text('Order ${tx.razorpayOrderId}: ${res.status}')),
                                              );
                                            }
                                          } catch (e) {
                                            if (context.mounted) {
                                              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
                                            }
                                          }
                                        },
                                        child: Text('Sync', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: c.brandGreen, decoration: TextDecoration.underline)),
                                      ),
                                    ],
                                  ],
                                ),
                              ],
                            ),
                          ],
                        ),
                      )),
                const SizedBox(height: 16),
                const Text('Wallet Ledger', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                if (wallet.ledger.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                    child: Text('No wallet ledger movements recorded yet.', style: TextStyle(fontSize: 13, color: c.textMuted)),
                  )
                else
                  ...wallet.ledger.map((row) {
                    final isCredit = row.deltaAmount >= 0;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: c.border)),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(row.description, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                Text(DateFormat('MMM d, jm').format(row.createdAt.toLocal()), style: TextStyle(fontSize: 12, color: c.textMuted)),
                              ],
                            ),
                          ),
                          Text(
                            '${isCredit ? '+' : ''}${row.deltaAmount}',
                            style: AppTheme.tabularStyle.copyWith(fontWeight: FontWeight.w900, color: isCredit ? c.brandGreen : c.danger),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
