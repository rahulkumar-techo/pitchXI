import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../app/theme/app_theme.dart';
import '../../../core/providers/core_providers.dart';
import '../../../core/widgets/app_bottom_sheet.dart';
import '../../../core/widgets/pitchxi_logo.dart';
import '../data/auth_provider.dart';
import 'google_signin_button.dart';

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key, required this.isRegister});

  final bool isRegister;

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final notifier = ref.read(authProvider.notifier);
    final ok = widget.isRegister
        ? await notifier.register(name: _nameCtrl.text, email: _emailCtrl.text, password: _passwordCtrl.text)
        : await notifier.login(email: _emailCtrl.text, password: _passwordCtrl.text);

    if (ok && mounted) {
      context.go('/home');
    }
  }

  Future<void> _signInWithGoogle() async {
    final ok = await ref.read(authProvider.notifier).signInWithGoogle();
    if (ok && mounted) {
      context.go('/home');
    }
  }

  Future<void> _configureServerSheet() async {
    final client = ref.read(apiClientProvider);
    final updatedUrl = await showAppBottomSheet<String>(
      context: context,
      builder: (_) => _ServerUrlSheet(initialUrl: client.baseUrl),
    );
    if (updatedUrl != null && updatedUrl.trim().isNotEmpty) {
      client.setBaseUrl(updatedUrl);
      if (mounted) setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final auth = ref.watch(authProvider);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          tooltip: 'Back',
          onPressed: () => context.go('/splash'),
        ),
        title: const PitchXiLogo(size: 30, showWordmark: true),
        actions: [
          if (kDebugMode)
            IconButton(
              tooltip: 'Configure development API URL',
              icon: Icon(Icons.tune_rounded, color: c.textMuted),
              onPressed: _configureServerSheet,
            ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(22),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      widget.isRegister ? 'Create your account' : 'Sign in to PitchXI',
                      style: const TextStyle(fontSize: 25, fontWeight: FontWeight.w800, letterSpacing: -0.4),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      widget.isRegister
                          ? 'Register to build fantasy XIs and join virtual contests.'
                          : 'Enter your credentials to access your matches and fantasy teams.',
                      style: TextStyle(fontSize: 14, color: c.textMuted),
                    ),
                    const SizedBox(height: 22),
                    if (auth.errorMessage != null) ...[
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: c.dangerSoft,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: c.danger.withValues(alpha: 0.5)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.error_outline_rounded, size: 18, color: c.danger),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(auth.errorMessage!, style: TextStyle(color: c.danger, fontSize: 13, fontWeight: FontWeight.w600)),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    if (widget.isRegister) ...[
                      TextFormField(
                        controller: _nameCtrl,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Full Name',
                          hintText: 'Your display name',
                          prefixIcon: Icon(Icons.person_outline_rounded),
                        ),
                        validator: (val) => (val == null || val.trim().length < 2) ? 'Enter at least 2 characters' : null,
                      ),
                      const SizedBox(height: 14),
                    ],
                    TextFormField(
                      controller: _emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Email Address',
                        hintText: 'you@example.com',
                        prefixIcon: Icon(Icons.email_outlined),
                      ),
                      validator: (val) => (val == null || !val.contains('@')) ? 'Enter a valid email address' : null,
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _passwordCtrl,
                      obscureText: _obscurePassword,
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _submit(),
                      decoration: InputDecoration(
                        labelText: 'Password',
                        hintText: 'Minimum 8 characters',
                        prefixIcon: const Icon(Icons.lock_outline_rounded),
                        suffixIcon: IconButton(
                          icon: Icon(_obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                          tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                          onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                        ),
                      ),
                      validator: (val) => (val == null || val.length < 8) ? 'Minimum 8 characters required' : null,
                    ),
                    const SizedBox(height: 22),
                    FilledButton(
                      onPressed: auth.isLoading ? null : _submit,
                      child: auth.isLoading
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4))
                          : Text(widget.isRegister ? 'Create Account' : 'Sign In'),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(child: Divider(color: c.border, height: 1)),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          child: Text(
                            'OR',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8, color: c.textMuted),
                          ),
                        ),
                        Expanded(child: Divider(color: c.border, height: 1)),
                      ],
                    ),
                    const SizedBox(height: 16),
                    GoogleSignInButton(
                      isLoading: auth.isLoading,
                      onPressed: _signInWithGoogle,
                    ),
                    const SizedBox(height: 14),
                    TextButton(
                      onPressed: () => context.go(widget.isRegister ? '/login' : '/register'),
                      child: Text(
                        widget.isRegister ? 'Already have an account? Sign In' : 'Need an account? Create one',
                        style: TextStyle(color: c.brandGreen, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ServerUrlSheet extends StatefulWidget {
  const _ServerUrlSheet({required this.initialUrl});
  final String initialUrl;

  @override
  State<_ServerUrlSheet> createState() => _ServerUrlSheetState();
}

class _ServerUrlSheetState extends State<_ServerUrlSheet> {
  late final TextEditingController _ctrl = TextEditingController(text: widget.initialUrl);

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppBottomSheet(
      title: 'Development API Endpoint',
      subtitle: 'Switch between USB-forwarded device and emulator hosts',
      footer: SheetActionRow(
        confirmLabel: 'Apply Endpoint',
        onConfirm: () => Navigator.of(context).pop(_ctrl.text),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _ctrl,
            keyboardType: TextInputType.url,
            decoration: const InputDecoration(
              labelText: 'Base URL',
              prefixIcon: Icon(Icons.link_rounded),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ActionChip(
                label: const Text('USB (127.0.0.1)'),
                onPressed: () => _ctrl.text = 'http://127.0.0.1:3000/api/v1',
              ),
              ActionChip(
                label: const Text('Emulator (10.0.2.2)'),
                onPressed: () => _ctrl.text = 'http://10.0.2.2:3000/api/v1',
              ),
            ],
          ),
        ],
      ),
    );
  }
}
