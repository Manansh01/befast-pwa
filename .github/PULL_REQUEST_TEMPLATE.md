## Summary

- Bug / Feature ID (`BUG-XXX` / `SEC-XXX`):
- What changed and why:

## Safety & Invariants Checklist

- [ ] Clinical triage logic (`src/lib/pcdm.ts`, `src/engine/triageEngine.ts`, `src/engine/cmp-sfl.ts`) untouched or 1,024-combo & invariant (`I1`–`I4`) tests verified
- [ ] Body/questions/CTAs `>= 18px` (`>= 13px` dense Bento/dock captions), touch targets `>= 48px` with `>= 12px` spacing
- [ ] `a[href="tel:108"]` stays visible and unobstructed across all screens
- [ ] Strict `<= 2.5s` Supabase `connect-src` with deterministic offline fallback and zero client-bundled AI/service keys
- [ ] All user-facing strings added to `en`, `hi`, and `mr` (`src/data/i18n.json`, `src/data/pranaCopy.ts`, `src/data/m4Copy.ts`)
- [ ] `docs/bug-log.md` and `CHANGELOG.md` updated
- [ ] `npm run verify` passes locally
