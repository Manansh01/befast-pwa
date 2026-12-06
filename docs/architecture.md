# Architecture

## Overview

**BE-FAST Stroke Check** is an offline-first, zero-backend React 19 + TypeScript PWA bundled with Vite and `vite-plugin-pwa` (Workbox `generateSW`). All triage evaluation, hospital distance sorting, QR generation, and multilingual copy run deterministically on-device.

## Component Map

- `src/App.tsx`: Root shell (`min-h-dvh`, `overflow-x-clip`), `language` persistence (`befast_language`), `theme` persistence (`befast_theme`), `haptics` persistence (`befast_haptics`), `beforeinstallprompt` install banner + offline-ready toast, `triageEpisodeId` counter, mounted-once `aria-live="polite"` region, `<html lang>` and `document.title` sync, optional `navigator.wakeLock`, and Escalation/Monitor views.
- `src/components/EmergencyHeader.tsx`: Sticky `<= 72px` header (`z-30`, `env(safe-area-inset-top)`) with `<a href="tel:108">` (`animate-pulse-once`) and segmented 3-way language toggle (`EN` | `हि` | `म`).
- `src/components/BefastWizard.tsx`: 5-step sequential wizard (`balance` → `eyes` → `face` → `arm` → `speech`) with segmented `B-E-F-A-S` progress bar, inline SVG domain illustrations, `tabIndex={-1}` heading focus on step transitions, tap-only TTS (`speakPrompt`), optional tap haptics, and `Back` navigation.
- `src/components/HospitalFinder.tsx`: Consumes `useStrokeLocation()` (4s GPS timeout + `errorReason` + Pune area fallback) and `rankHospitals()` over static `hospitals.json`, showing polite `"Locating you..."` status, non-shifting skeleton distance badges, call-button pressed state, localized hospital/area display names, and universal Maps/`tel:` links.
- `src/components/StrokePassportCard.tsx`: Manages per-episode `lastKnownWell` with a live minute elapsed timer chip (component state only), semi-persistent `befast.passport.v2` fields with reload confirmation banner, storage-unavailable fallback notice, `QRCodeSVG` with white quiet zone, `Copy summary` clipboard fallback, and sanitized `wa.me`/`sms:` share links.

## Data Flow & Decision Engines

- `src/engine/triageEngine.ts`: Pure `evaluateBefast(responses)` partitions all `4^5 = 1,024` states into `EMERGENCY_ESCALATE` (`POSITIVE_SIGN_DETECTED` or `UNSURE_SIGN_CONSERVATIVE_ESCALATION`) or `LOW_SUSPICION_MONITOR` (`NO_SIGNS_REPORTED`).
- `src/engine/hospitalRanker.ts`: Pure `rankHospitals(hospitals, location)` computes Haversine km in `gps` mode, matches `hospital.area` or `hospital.areas[].key` in `area` mode, and breaks ties with `comprehensive` before `primary`.
- `src/utils/passport.ts`: Pure `buildPassportPayload(input, now)` formats QR/WhatsApp/SMS text with control-character stripping, length caps, and `now`-derived `Recorded at`.

## Offline Strategy

- `vite-plugin-pwa` (`registerType: 'autoUpdate'`) precaches all `dist/` JS, CSS, HTML, SVG, `woff2` font (`public/fonts/inter-var-latin.woff2`), and `manifest.webmanifest` assets (`10` entries, `406.13 KiB`) and registers a `NavigationRoute` bound to `index.html`.
- No runtime API calls (`connect-src 'self'`). Geolocation and `speechSynthesis` degrade silently when offline or unsupported.

## Internationalization (`i18n`)

- Single typed JSON dictionary (`src/data/i18n.json` validated by `src/data/i18n.ts` via `satisfies Record<Language, TranslationSchema>`) covering `en`, `hi`, and `mr`.
- Hospital and area transliterations live in `src/data/hospitals.json` (`name_hi`, `name_mr`, `areas[].hi/mr`) with English fallback in `src/data/hospitals.ts`.

## State & Storage Model

- **Per-episode (memory only):** `responses`, `currentStepIndex`, `outcome`, `lastKnownWell`, `lastKnownWellSelectedAt`, and GPS coordinates. Reset on `Start Over` (`key={triageEpisodeId}`).
- **Semi-persistent (`localStorage` key `befast.passport.v2`):** `onBloodThinners`, `patientAge`, `emergencyContactPhone`, `savedAtIso`. Migrates legacy `befast_stroke_passport_v1` (dropping `lastKnownWell`/`createdAtIso`) and requires user confirmation (`Yes, use`) before inclusion in shared payloads.
- **Preferences (`localStorage`):** `befast_language` (`'en' | 'hi' | 'mr'`), `befast_theme` (`'light' | 'dark'`), `befast_haptics` (`'on' | 'off'`), `befast_install_dismissed` (`'true'`), `befast_offline_toast_shown` (`'true'`).
