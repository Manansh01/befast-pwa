# Architecture

## Overview

**BE-FAST Stroke Check** is an offline-first, zero-backend React 19 + TypeScript PWA bundled with Vite and `vite-plugin-pwa` (Workbox `generateSW`). All triage evaluation, hospital distance sorting, QR generation, and multilingual copy run deterministically on-device.

## Component & Hook Map

- `src/App.tsx`: Root shell (`min-h-dvh`, `overflow-x-clip`), `language`/`theme`/`haptics` state, `triageEpisodeId` counter, mounted-once `aria-live="polite"` region, `<html lang>`/`document.title`/`data-theme` sync, `ErrorBoundary`, and lazy-loaded `StrokePassportCard` (`Suspense`).
- `src/components/ErrorBoundary.tsx`: Localized crash fallback keeping `<a href="tel:108">` unobstructed and resetting episode state.
- `src/components/EmergencyHeader.tsx`: Memoized sticky `<= 72px` header (`z-30`, `env(safe-area-inset-top)`) with `<a href="tel:108">` (`animate-pulse-once`) and segmented 3-way language toggle (`EN` | `हि` | `म`).
- `src/components/BefastWizard.tsx` + `src/components/wizard/` (`BefastProgressBar.tsx`, `WizardDomainArtwork.tsx`): 5-step sequential wizard (`balance` → `eyes` → `face` → `arm` → `speech`), inline SVG artwork, `tabIndex={-1}` heading focus on transitions, tap-only TTS, optional tap haptics, and `Back` navigation.
- `src/components/EscalationHero.tsx` & `src/components/MonitorView.tsx`: Dedicated Escalation red hero card (with `Call 108 now` + sign chips) and calm Monitor screen.
- `src/components/HospitalFinder.tsx` + `src/components/hospital/HospitalCard.tsx`: Consumes `useGeolocation()` and `rankHospitals()` over static `hospitals.json`, rendering memoized `HospitalCard` items with polite `locating`/`coarse`/`refined` status notices, an `Approximate` badge for coarse fixes, stable card order across GPS refinement, and an explicit no-coverage state (city search fallback; `108` only for cities without verified data).
- `src/components/StrokePassportCard.tsx` + `src/components/passport/` (`LastKnownWellSection.tsx`, `PassportIntakeForm.tsx`, `PassportShareSection.tsx`): Lazy-loaded below-the-fold Passport managing per-episode `lastKnownWell` + live minute timer, reload-gated `befast.passport.v2` fields, `QRCodeSVG` with white quiet zone, `Copy summary` clipboard fallback, and sanitized `wa.me`/`sms:` share links.
- `src/components/AppStatusBanners.tsx`: Dismissible `beforeinstallprompt` install banner, one-time offline-ready toast, and Theme/Haptics toggles.
- `src/hooks/` (`useGeolocation.ts`, `usePwaLifecycle.ts`, `useWakeLock.ts`): Modular hooks for progressive coarse→refine geolocation (bounded refine window, distinct denied/unavailable/timeout/insecure/unsupported states, manual city override, retry, watch cleanup), PWA install/offline lifecycle, and optional screen wake lock.
- `src/constants/app.ts` & `src/utils/` (`storage.ts`, `clipboard.ts`, `lkwTimer.ts`, `passport.ts`, `tts.ts`, `haptics.ts`): Centralized constants, safe `localStorage` wrapper, and pure formatters/sanitizers.

## Data Flow & Decision Engines

- `src/engine/triageEngine.ts`: Pure `evaluateBefast(responses)` partitions all `4^5 = 1,024` states into `EMERGENCY_ESCALATE` (`POSITIVE_SIGN_DETECTED` or `UNSURE_SIGN_CONSERVATIVE_ESCALATION`) or `LOW_SUSPICION_MONITOR` (`NO_SIGNS_REPORTED`).
- `src/engine/hospitalRanker.ts`: Pure `rankHospitals(hospitals, location, options)` computes Haversine km in `gps`/`city` mode, hides results beyond the `MAX_HOSPITAL_SEARCH_RADIUS_KM` coverage guard, matches `hospital.area` or `hospital.areas[].key` in `area` mode, breaks ties with `comprehensive` before `primary`, and accepts `stableOrder` to freeze card order while distance labels update.
- `src/utils/passport.ts`: Pure `buildPassportPayload(input, now)` formats QR/WhatsApp/SMS text with control-character stripping, length caps, and `now`-derived `Recorded at`.

## Offline Strategy

- `vite-plugin-pwa` (`registerType: 'autoUpdate'`) precaches all `dist/` JS (entry + lazy `StrokePassportCard` chunk), CSS, HTML, SVG, `woff2` font (`public/fonts/inter-var-latin.woff2`), and `manifest.webmanifest` assets (`11` entries, `413.13 KiB`) and registers a `NavigationRoute` bound to `index.html`.
- No runtime API calls (`connect-src 'self'`). Geolocation and `speechSynthesis` degrade silently when offline or unsupported.

## Internationalization (`i18n`)

- Single typed JSON dictionary (`src/data/i18n.json` validated by `src/data/i18n.ts` via `satisfies` check) covering `en`, `hi`, and `mr`.
- Hospital and area transliterations live in `src/data/hospitals.json` (`name_hi`, `name_mr`, `areas[].hi/mr`) with English fallback in `src/data/hospitals.ts`.

## State & Storage Model

- **Per-episode (memory only):** `responses`, `currentStepIndex`, `outcome`, `lastKnownWell`, `lastKnownWellSelectedAt`, and GPS coordinates. Reset on `Start Over` (`key={triageEpisodeId}`).
- **Semi-persistent (`localStorage` key `befast.passport.v2`):** `onBloodThinners`, `patientAge`, `emergencyContactPhone`, `savedAtIso`. Migrates legacy `befast_stroke_passport_v1` (dropping `lastKnownWell`/`createdAtIso`) and requires user confirmation (`Yes, use`) before inclusion in shared payloads.
- **Preferences (`localStorage`):** `befast_language` (`'en' | 'hi' | 'mr'`), `befast_theme` (`'light' | 'dark'`), `befast_haptics` (`'on' | 'off'`), `befast_install_dismissed` (`'true'`), `befast_offline_toast_shown` (`'true'`).
