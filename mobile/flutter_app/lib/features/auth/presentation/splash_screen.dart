import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/widgets/pitchxi_logo.dart';
import '../data/auth_provider.dart';
import 'google_signin_button.dart';

class SplashScreen extends ConsumerWidget {
  const SplashScreen({super.key});

  Future<void> _continueWithGoogle(BuildContext context, WidgetRef ref) async {
    final ok = await ref.read(authProvider.notifier).signInWithGoogle();
    if (!ok && context.mounted) {
      final err = ref.read(authProvider).errorMessage;
      if (err != null) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
      }
      return;
    }
    if (ok && context.mounted) {
      context.go('/home');
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colors;
    final auth = ref.watch(authProvider);
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 18),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: (constraints.maxHeight - 36).clamp(0, double.infinity),
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 460),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const PitchXiLogo(size: 34, showWordmark: true),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: c.surface,
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: c.border),
                              ),
                              child: Text(
                                'VIRTUAL ARENA',
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8, color: c.textMuted),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 20),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            AspectRatio(
                              aspectRatio: 16 / 9,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0E1726),
                                  borderRadius: BorderRadius.circular(18),
                                  border: Border.all(color: c.border),
                                ),
                                clipBehavior: Clip.antiAlias,
                                child: CustomPaint(
                                  painter: const _MinimalPitchBackdropPainter(),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 24),
                                    child: Center(
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Container(
                                            width: 58,
                                            height: 58,
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF162235),
                                              borderRadius: BorderRadius.circular(16),
                                              border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
                                            ),
                                            child: const PitchXiMark(scale: 1.15),
                                          ),
                                          const SizedBox(width: 14),
                                          Column(
                                            mainAxisSize: MainAxisSize.min,
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              RichText(
                                                text: const TextSpan(
                                                  style: TextStyle(
                                                    fontSize: 30,
                                                    fontWeight: FontWeight.w800,
                                                    letterSpacing: -0.8,
                                                    color: Color(0xFFF8FAFC),
                                                  ),
                                                  children: [
                                                    TextSpan(text: 'Pitch'),
                                                    TextSpan(text: 'XI', style: TextStyle(color: Color(0xFF18C78A))),
                                                  ],
                                                ),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                'FANTASY CRICKET ARENA',
                                                style: TextStyle(
                                                  fontSize: 10,
                                                  fontWeight: FontWeight.w700,
                                                  letterSpacing: 1.4,
                                                  color: Colors.white.withValues(alpha: 0.62),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 22),
                            Text(
                              'Pick your XI.\nCompete with precision.',
                              style: TextStyle(
                                fontSize: 28,
                                height: 1.15,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.6,
                                color: c.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              'Select 11 players within the 100.0 credit cap, assign Captain (2.0×) and Vice-Captain (1.5×), and follow live server-calculated rankings.',
                              style: TextStyle(fontSize: 14, height: 1.45, color: c.textMuted),
                            ),
                            const SizedBox(height: 14),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              decoration: BoxDecoration(
                                color: c.surface,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: c.border),
                              ),
                              child: Row(
                                children: [
                                  Icon(Icons.shield_outlined, size: 18, color: c.brandGreen),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      'Virtual points only — zero real-money entry or cash prizes.',
                                      style: TextStyle(fontSize: 12, color: c.textMuted, fontWeight: FontWeight.w500),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 20),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            FilledButton(
                              onPressed: auth.isLoading ? null : () => context.go('/register'),
                              child: const Text('Create Account'),
                            ),
                            const SizedBox(height: 10),
                            GoogleSignInButton(
                              isLoading: auth.isLoading,
                              onPressed: () => _continueWithGoogle(context, ref),
                            ),
                            const SizedBox(height: 10),
                            OutlinedButton(
                              onPressed: auth.isLoading ? null : () => context.go('/login'),
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size.fromHeight(48),
                                side: BorderSide(color: c.border),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              ),
                              child: Text('Sign In', style: TextStyle(color: c.textPrimary, fontWeight: FontWeight.w700)),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _MinimalPitchBackdropPainter extends CustomPainter {
  const _MinimalPitchBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final linePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.06)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;

    final center = Offset(size.width / 2, size.height / 2);
    canvas.drawCircle(center, size.shortestSide * 0.44, linePaint);
    canvas.drawRect(
      Rect.fromCenter(center: center, width: size.width * 0.16, height: size.height * 0.78),
      linePaint,
    );
  }

  @override
  bool shouldRepaint(covariant _MinimalPitchBackdropPainter old) => false;
}
