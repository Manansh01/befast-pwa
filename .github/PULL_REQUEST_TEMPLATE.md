## Summary

- Bug / Feature ID (`BUG-XXX` / `SEC-XXX`):
- What changed and why:

## Safety & Invariants Checklist

- [ ] Clinical triage logic (`src/engine/triageEngine.ts`) untouched or 1,024-combo tests verified
- [ ] All text `>= 20px`, primary CTAs `22px` bold, touch targets `>= 48px` with `>= 12px` spacing
- [ ] `a[href="tel:108"]` stays visible and unobstructed across all screens
- [ ] Zero external network/CDN calls (`connect-src 'self'`)
- [ ] All user-facing strings added to `en`, `hi`, and `mr` in `src/data/i18n.json`
- [ ] `docs/bug-log.md` and `CHANGELOG.md` updated
- [ ] `npm run verify` passes locally
