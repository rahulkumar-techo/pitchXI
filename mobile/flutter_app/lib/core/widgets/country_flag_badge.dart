import 'package:flutter/material.dart';
import '../../app/theme/app_theme.dart';
import '../constants/countries.dart';

class CountryFlagChip extends StatelessWidget {
  const CountryFlagChip({
    super.key,
    required this.codeOrIso,
    this.fallbackName,
    this.compact = false,
  });

  final String codeOrIso;
  final String? fallbackName;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final country = CountryCatalog.resolve(codeOrIso);
    final flag = country?.flagEmoji ?? '🏳️';
    final label = country?.name ?? fallbackName ?? codeOrIso;

    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 7 : 10, vertical: compact ? 3 : 5),
      decoration: BoxDecoration(
        color: c.surfaceAlt,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: c.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(flag, style: TextStyle(fontSize: compact ? 13 : 15)),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: compact ? 11 : 12, fontWeight: FontWeight.w600, color: c.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}

Future<void> showCountriesDirectorySheet(BuildContext context) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    constraints: const BoxConstraints(maxWidth: 560),
    builder: (ctx) => const _CountriesDirectorySheet(),
  );
}

class _CountriesDirectorySheet extends StatefulWidget {
  const _CountriesDirectorySheet();

  @override
  State<_CountriesDirectorySheet> createState() => _CountriesDirectorySheetState();
}

class _CountriesDirectorySheetState extends State<_CountriesDirectorySheet> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final filtered = CountryCatalog.all.where((country) {
      if (_query.trim().isEmpty) return true;
      final q = _query.trim().toLowerCase();
      return country.name.toLowerCase().contains(q) ||
          country.iso.toLowerCase().contains(q) ||
          country.cricketCode.toLowerCase().contains(q);
    }).toList();

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: DraggableScrollableSheet(
        initialChildSize: 0.78,
        minChildSize: 0.5,
        maxChildSize: 0.94,
        expand: false,
      builder: (_, scrollCtrl) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('All Countries (${filtered.length})', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                IconButton(onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close_rounded)),
              ],
            ),
            const SizedBox(height: 8),
            TextField(
              onChanged: (v) => setState(() => _query = v),
              decoration: const InputDecoration(
                hintText: 'Search country name or code...',
                prefixIcon: Icon(Icons.search_rounded, size: 20),
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: ListView.separated(
                controller: scrollCtrl,
                itemCount: filtered.length,
                separatorBuilder: (_, _) => Divider(height: 1, color: c.border),
                itemBuilder: (_, idx) {
                  final item = filtered[idx];
                  return ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                    leading: Text(item.flagEmoji, style: const TextStyle(fontSize: 26)),
                    title: Text(item.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                    subtitle: Text('ISO: ${item.iso}', style: TextStyle(fontSize: 12, color: c.textMuted)),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(color: c.surfaceAlt, borderRadius: BorderRadius.circular(8)),
                      child: Text(item.cricketCode, style: AppTheme.tabularStyle.copyWith(fontSize: 12, fontWeight: FontWeight.w800)),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    ),
    );
  }
}
