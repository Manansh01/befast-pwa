# Security Policy

## Supported Versions

| Version            | Supported              |
| ------------------ | ---------------------- |
| `0.6.x` (`master`) | Yes                    |
| `< 0.6.0`          | No (upgrade to latest) |

## Scope

In scope:

- Client-side PWA code (`src/`, `index.html`, `public/_headers`)
- Input sanitization, `localStorage` validation, and outbound URI generation (`tel:`, `sms:`, `wa.me`, Google Maps)
- Content Security Policy (CSP) and offline Service Worker precaching
- Supply-chain and build scripts (`package.json`, `scripts/validate-hospitals.mjs`)

Out of scope:

- Third-party external apps opened by the user (`wa.me`, OS dialer, SMS app, Google Maps)
- Physical access to an unlocked device's browser `localStorage` (documented as an accepted risk in `docs/threat-model.md`)

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Report privately to `[SECURITY CONTACT EMAIL]` with:

1. Affected file(s) and reproduction steps.
2. Expected vs actual behavior and impact.

We aim to acknowledge reports within 48 hours and publish a fix with a `SEC-XXX` entry in `docs/bug-log.md`.
