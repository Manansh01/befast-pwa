# Known Issues & Open Gaps

This document summarizes known open items tracked across [docs/bug-log.md](bug-log.md), [docs/data-verification.md](data-verification.md), and [docs/translation-review.md](translation-review.md).

## 1. Open Dataset & Localization Gaps (Human Review Required)

- **`BUG-012` (Low, Open):** `sahyadri-hadapsar` and `sahyadri-deccan` in [src/data/hospitals.json](../src/data/hospitals.json) share the same emergency phone number (`+912067215000`). Both numbers are flagged by `scripts/validate-hospitals.mjs` at build time and require human phone-call verification.
- **Hospital coordinates, ER numbers, and stroke tiers:** All 10 hospital records in [docs/data-verification.md](data-verification.md) still await signed human phone/pin confirmation before public rollout.
- **Hindi (`hi`) & Marathi (`mr`) native-speaker review:** All Devanagari copy in [src/data/i18n.json](../src/data/i18n.json) and hospital transliterations in [docs/translation-review.md](translation-review.md) remain unverified by a native clinician/speaker.
- **Legacy `area` string separators (Low):** Mixed `"/"` and `"&"` characters in the legacy `area` field of `hospitals.json` are preserved intentionally for compatibility with `src/engine/decisionEngine.test.ts` (multi-key `areas[]` drives current UI filtering).

## 2. Open Accessibility & UX Items

- **`A11Y-001` (Low, Open):** On viewports under `360px`, compact header labels (`"Call 108"`, `"EN"`, `"हि"`, `"म"`) differ from full `aria-label` strings (`"Call 108 Ambulance"`, `"English"`), which triggers a Lighthouse `label-content-name-mismatch` advisory.

## 3. Items Requiring a Physical Device

- **Android TalkBack:** Confirm heading focus transitions (`tabIndex={-1}`), single mounted `aria-live="polite"` step announcements, and focusable `aria-disabled="true"` `Listen` button behavior.
- **TTS Voices on Android Chrome / Samsung Internet:** Confirm real `voiceschanged` timing and `mr-IN` vs `hi-IN` voice fallback.
- **Haptics (`navigator.vibrate`):** Confirm subtle tap (`10ms`) and Escalation (`[40, 40, 40]`) behavior under Android system haptics settings.
- **PWA Install Prompt (`beforeinstallprompt`):** Verify Android Chrome install sheet and maskable home-screen icon rendering.
- **Dark Mode & High Contrast in Sunlight:** Confirm `#0B1120` dark palette readability and QR code scanning glare resistance outdoors.
