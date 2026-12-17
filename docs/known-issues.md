# Known Issues & Open Gaps

This document summarizes known open items tracked across [docs/bug-log.md](bug-log.md), [docs/data-verification.md](data-verification.md), and [docs/translation-review.md](translation-review.md).

## 1. Open Dataset & Localization Gaps (Human Review Required)

- **`BUG-012` (Low, Open):** `sahyadri-hadapsar` and `sahyadri-deccan` in [src/data/hospitals.json](../src/data/hospitals.json) share the same emergency phone number (`+912067215000`). Flagged by `scripts/validate-hospitals.mjs` at build time and awaits human ER desk verification.
- **Pan-India (`332` facilities / `307` cities) & Pune hospital sign-off:** Seed entries in [src/data/indiaHospitals.json](../src/data/indiaHospitals.json) and [docs/data-verification.md](data-verification.md) rely on public/curated city-level hospital baselines and can be verified in-app via Hospital Hub (`er_verified` / `community_confirmed`) alongside human phone/coordinate checks.
- **Hindi (`hi`) & Marathi (`mr`) native-speaker review:** All Devanagari UI dictionaries (`i18n.json`, `pranaCopy.ts`, `m4Copy.ts`, `triageContent.ts`) and hospital transliterations in [docs/translation-review.md](translation-review.md) remain unverified by a native clinician/speaker.

## 2. Open Deployment & Accessibility Items

- **Vercel Public Env Config:** When redeploying to Vercel via [vercel.json](../vercel.json), public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` must be configured in Vercel Project Settings (`Production` & `Preview`) so online Supabase/Gemini calls run cleanly instead of dropping into deterministic offline mode.
- **`A11Y-001` (Low, Open):** Baseline v0.8 Lighthouse flagged `label-content-name-mismatch` on compact `< 360px` top-bar buttons; re-capturing a post-v1.0.0 Lighthouse audit against the deployed Vercel URL is pending.

## 3. Items Requiring a Physical Device

- **Android TalkBack:** Confirm heading focus transitions (`tabIndex={-1}`), single mounted `aria-live="polite"` announcements, and focusable `aria-disabled="true"` `Listen` behavior across `LaunchSplash`, `PranaTriageWizard`, `LiveCoachView`, and `ErDeskView`.
- **TTS Voices & Web Audio Metronome on Android Chrome / Samsung Internet:** Confirm `voiceschanged` timing, `mr-IN` → `hi-IN` fallback disclosure, and Web Audio `110 BPM` CPR pulse behavior under phone silent/hardware modes.
- **Phone OTP SMS Delivery & Outdoor Readability:** Verify live India `+91` SMS OTP throughput on Supabase Auth and Matte Graphite vs. Daylight Clinical ABDM QR legibility in bright outdoor sunlight.
