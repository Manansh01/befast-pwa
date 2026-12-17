# Security Policy

## Supported Versions

| Version          | Supported              |
| ---------------- | ---------------------- |
| `1.0.x` (`main`) | Yes                    |
| `< 1.0.0`        | No (upgrade to latest) |

## Scope

In scope:

- Client-side PWA code (`src/`, `index.html`, `public/_headers`, `vercel.json`)
- Input sanitization, `localStorage` / `IndexedDB` (`prana108_db`) validation, and outbound URI generation (`tel:`, `sms:`, `wa.me`, Google Maps)
- Supabase PostgreSQL schema/RLS (`supabase/migrations/`) and Edge Functions (`supabase/functions/*`, including `_shared/security.ts` and `triage-assist` AI guardrails)
- Anti-swatting / trust scoring (`src/engine/hv-trust.ts`), strict `CMP-SFL` monotonic floor, CSP headers, and supply-chain scripts

Out of scope:

- Third-party external apps opened by the user (`wa.me`, OS dialer, SMS app, Google Maps)
- Physical access to an unlocked device's browser `localStorage` / `IndexedDB` (documented in `docs/threat-model.md`)

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Report privately via GitHub Security Advisories (`https://github.com/Manansh01/befast-pwa/security/advisories`) or directly to the repository maintainer (`@Manansh01`) with:

1. Affected file(s) or Edge Function endpoint and reproduction steps.
2. Expected vs actual behavior and impact.

We aim to acknowledge reports within 48 hours and record resolved issues with a `SEC-XXX` entry in `docs/bug-log.md`.
