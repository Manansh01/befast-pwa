# ADR 0007: Strict CSP & Outbound URI Sanitization

- **Status:** Accepted (`SEC-001`, `SEC-003`)

## Context

As a zero-backend emergency medical-awareness PWA handling user-typed phone numbers and sharing text over `tel:`, `sms:`, and `wa.me`, injected scripts or control characters could tamper with emergency escalation.

## Decision

Enforce `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';` via `<meta http-equiv="Content-Security-Policy">` in `index.html` and matching HTTP headers (`frame-ancestors 'none'`) in `public/_headers` and `docs/deployment.md`. Sanitize all user inputs and outbound URI parameters in `src/utils/passport.ts` and block `dangerouslySetInnerHTML`/`eval`/`new Function` via static tests in `src/utils/security.test.ts`.

## Consequences

- **Positive:** Blocks inline scripts, third-party telemetry, clickjacking, and scheme/line injection cleanly without needing `'unsafe-inline'`.
- **Trade-off:** All fonts, icons, and styles must be bundled locally (`public/fonts/`, Tailwind build CSS) rather than loaded via CDN or inline `<style>` tags.
