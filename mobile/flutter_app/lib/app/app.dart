import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/providers/core_providers.dart';
import '../features/auth/data/auth_provider.dart';
import 'router.dart';
import 'theme/app_theme.dart';

class PitchXiApp extends ConsumerStatefulWidget {
  const PitchXiApp({super.key});

  @override
  ConsumerState<PitchXiApp> createState() => _PitchXiAppState();
}

class _PitchXiAppState extends ConsumerState<PitchXiApp> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(authProvider.notifier).restoreSession());
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp.router(
      title: 'PitchXI',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.build(Brightness.light),
      darkTheme: AppTheme.build(Brightness.dark),
      themeMode: themeMode,
      routerConfig: router,
    );
  }
}
