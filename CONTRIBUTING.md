# Contributing

Thank you for helping improve **BE-FAST Stroke Check**.

## Process for Fixes & Changes

1. **Assign one bug ID** (`BUG-XXX` or `SEC-XXX`) per fix before editing.
2. **Write a failing test first** where possible (Vitest unit/component test, `vitest-axe` check, or Playwright e2e test).
3. **Keep one Conventional Commit per fix group** (`fix(scope): ...`, `feat(scope): ...`, `docs(...): ...`) with bug IDs and `Tests:` in the commit body.
4. **Update `docs/bug-log.md` and `CHANGELOG.md`** in the same commit or release commit.
5. **Create an annotated git tag** (`git tag -a vX.Y.Z -m "..."`) per release.
6. **Never mark `"Verified by"`** in `docs/bug-log.md`, `docs/data-verification.md`, or `docs/translation-review.md` without an explicit human sign-off.

## Verification Before Opening a PR

Run the full verification pipeline in the repository root:

```bash
npm run verify
```

This runs `tsc --noEmit`, `vitest run`, `npm run build` (including `scripts/validate-hospitals.mjs`), and `playwright test`.
