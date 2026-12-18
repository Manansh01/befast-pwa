# Changelog

All notable changes to **Prana 108 — Golden Hour Emergency Care** (upgraded from BE-FAST Stroke Check PWA) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Tagging Scheme Note:** Earlier repository tags (`demo-ready`, `v1.0-mvp`, `v1.0.1-mvp`, `v1.0.2-mvp`) belong to earlier hackathon kit milestones, `v0.2.0`–`v0.8.0` track the single-condition Pune-only BE-FAST stroke releases, and **`v1.0.0`** jumps directly from `0.8.0` to mark the full 4-domain **Prana 108** clinical, Pan-India (`307` cities), and Supabase + Gemini PWA release (`milestone-m1`–`milestone-m4`).

## [Unreleased]

### Security

- **Strict `/er-desk` Institute Login Gate (`ErDeskView.tsx`, `syncEngine.ts`, `supabase/functions/er-desk/index.ts`):** Locked all queue controls (`Refresh Queue`, `Simulate Incoming Alert`), empty-queue card, and pre-alert cards behind verified institute login (`inMemoryErSession`), cleared alerts and errors on sign-out, enforced city and `target_hospital_id` authorization scope in both `GET` and `PATCH`, added `10 / 300s` login rate limiting and `timingSafeEqualHex` token verification, and wired false-alarm strike progression via `evaluatePreAlertSecurity`.
- **Supabase Migration & Edge Function Hardening (`202612180001_security_dpdp_fixes.sql`, `_shared/security.ts`, `pre-alert`, `triage-assist`, `hospital-verify`, `hospital-submit`):** Added atomic row-locked `consume_rate_limit` RPC, restricted `SECURITY DEFINER` function execute ACLs to `postgres` / `service_role` with pinned `search_path`, scheduled daily `pg_cron` 30-day DPDP audit purge (`prana108_dpdp_30d_purge`), eliminated hardcoded HMAC fallback literals, preserved returning-caller strikes/cooldowns in `pre-alert`, checked database write errors, tightened `triage-assist` to a `2200ms` server deadline + IP rate limit (`20 / 60s`), and enforced client `2500ms` (`TIMINGS_MS.networkTimeoutMs`) timeouts.

### Fixed

- **Clinical Triage, Routing, Outbox & Shell Bugs:** Preserved extra `initialPreFill` LVO/seizure/hypoglycemia flags and `droppedResponsiveness` instant-coach short-circuit in `PranaTriageWizard.tsx`; penalized `stabilization_only` PHCs (`pCap = 14.0`) below capable specialty centers for `HYPERACUTE_SPECIALTY` in `gh-cwr.ts`; preferred `mapsDirectionsUrl` / `telUri` and category-accurate badges in `HospitalCard.tsx`; fixed Passport thinners `'unknown'` fallback and Doctor QR clinical context in `StrokePassportCard.tsx` and `App.tsx`; synced `TopChrome` city state; added `submitVersion` retry support in `SymptomAssistantSheet.tsx`; cleaned up `SettingsSheet.tsx` save timer on unmount; cancelled outbox items on 10s retract (`cancelOutboxPreAlert`) and retained transient `401`/`408`/`429` outbox entries for retry.
- **ER Desk Login Alert Race (`ErDeskView.tsx`):** Added monotonic `loadSeqRef` sequencing around `loadErDeskAlerts()` so initial fetch completion cannot overwrite newly simulated alerts or signed-out state.

### Changed

- **Build Chunking, Dataset Validation & Test Stability (`vite.config.ts`, `validate-hospitals.mjs`, `vitest.config.ts`, `scripts/run-e2e.mjs`):** Configured Vite/Rolldown `manualChunks` eliminating the `>500 kB` chunk warning (`index` `372.32 kB` / `92.91 kB` gzip; `46` precache entries), extended `validate-hospitals.mjs` across all `332` Pan-India records, stabilized Vitest (`testTimeout: 15000`, `maxWorkers: 2`), resolved the Windows Playwright `webServer` teardown hang via in-process Vite preview (`scripts/run-e2e.mjs`), and updated verified suite counts (`34` Vitest files / `195` tests; `8` Playwright specs × `2` viewports = `16` cases).

## [1.0.0] - 2026-12-17

### Added

- **Brand Identity & 7.5s Launch Choreography (`milestone-m1`, `d655067`):** `PranaLogo.tsx` pure inline SVG Heart-ECG emblem, `LaunchSplash.tsx` GPU-composited `7.5s` every-launch sequence (instant fade under `prefers-reduced-motion` + skip control), Daylight Clinical & Matte Graphite themes, and self-hosted `Plus Jakarta Sans` + `JetBrains Mono` typography (`useTheme.ts`).
- **New Clinical Home & Navigation Shell (`milestone-m1`, `d655067`):** `TopChrome.tsx`, floating `BottomDock.tsx` (`tel:108` unobstructed at all times), `PranaHome.tsx` (`HOLD 3s EMERGENCY` transducer via `HoldEmergencyButton.tsx`, 2x2 Bento Category Grid, Quick Symptom box, Printable Wallet ID card `WalletIdModal.tsx`), `SettingsSheet.tsx`, `PrivacyNoticeModal.tsx` (DPDP Act 2023 + 1-tap local export/double-tap wipe), `RightsModal.tsx` (Good Samaritan Law), `OtpVerifySheet.tsx`, and `medicalProfile.ts`.
- **4 Flagship Deterministic Offline Engines (`milestone-m2`, `2780264`):**
  - `src/lib/pcdm.ts` (**PCDM**): Multi-domain (`neuro`, `cardiac`, `airway`, `trauma`) decision engine preserving all `1,024` BE-FAST safety invariants (`781` positive / `211` unsure / `32` conservative) with AHA/ASA 2026 acute windows, LVO cues, cardiac arrest override, and `STOP — DO NOT` warnings.
  - `src/engine/gh-cwr.ts` (**GH-CWR**): Golden-Hour Capability-Window Router preventing transfer-trap routing and supporting `PM-JAY` / public ER tie-breaks and 2x rural capability reach-out.
  - `src/engine/cmp-sfl.ts` (**CMP-SFL**): Conservative trilingual (`en`/`hi`/`mr`) symptom fusion lattice merging local lexicon/Hinglish matching with optional server AI priors under strict monotonic safety guards (`enforceMonotonicSafetyFloor`).
  - `src/engine/hv-trust.ts` (**HV-Trust**): Split-authority hospital trust consensus (`er_verified`, `community_confirmed`, `flagged_stale`) and anti-swatting anomaly/cooldown defense.
- **4-Domain Wizards, Live Coaches & Hybrid AI Assistant (`milestone-m2`, `f820f0f`):** `PranaTriageWizard.tsx` (Alone-caller alert step, infant/adult branches, symptom pre-fill), `LiveCoachView.tsx` (synthesized Web Audio 110 BPM CPR metronome with zero MP3s, infant/adult Choking coaching, Tourniquet timer/check), `EmergencyEscalationView.tsx`, and `SymptomAssistantSheet.tsx`.
- **Pan-India 307-City Database, IndexedDB & Supabase Backend (`milestone-m3`, `ce91f77`):** `src/data/indiaHospitals.json` (`332` hospitals mapped across `307` cities / `287` districts / `36` States & UTs), `src/db/pranaDb.ts` (`prana108_db` district sync & offline outbox), `src/services/syncEngine.ts`, `supabase/migrations/202612170001_prana108_schema.sql` (strict RLS + `phone_hash` HMAC audit retention), and Edge Functions (`hospitals-sync`, `hospital-submit`, `hospital-verify`, `pre-alert`, `triage-assist`).
- **Hospital Hub, Dispatcher Script, ABDM Flip-to-Doctor & `/er-desk` (`milestone-m4`, `3eea7db`):** In-app OTP-gated Add/Verify Hospital Hub (`HospitalHubModals.tsx`), `108` Dispatcher Call Script (`+ 112/1033`), 1-Tap Family WhatsApp Beacon, high-contrast Flip-to-Doctor ABDM QR Passport mode, `/er-desk` live bay-acknowledgment console (`ErDeskView.tsx`), and release notes at `docs/releases/v1.0.0.md`.
- **Vercel Production Configuration (`1025750`):** `vercel.json` with `/er-desk` SPA rewrite, `https://*.supabase.co` CSP headers, immutable `/assets`/`/fonts` caching, and `no-cache` headers on `sw.js`, `manifest.json`, `index.html`, and `workbox-*.js`.

### Changed

- **Toolchain & Core Security Upgrades (`37b9046`):** Vite `8.4.2`, React `19.3.1`, Vitest `5.1.2`, TypeScript `6.0.3`, `vite-plugin-pwa` `2.0.0`, Tailwind CSS `4.3.5`, Playwright `1.66.0`, `jsdom` `31.3.0`; added `src/vite-env.d.ts`, `ES2023` target, and refactored shared URI builders.
- **Gemini AI Integration (`bb9fba7`, `fb953ce`, `72a4b14`):** Resolved `503 BOOT_ERROR` in `supabase/functions/triage-assist/index.ts`, migrated from deprecated `gemini-2.5-flash` (`404`) to **`gemini-3.5-flash-lite`** (with `gemini-3.8-flash` fallback on `404`), calibrated `[0.0–1.0]` independent category scores, tuned Devanagari output lengths for the `2200ms` server abort cap, and added non-sensitive `fallbackReason` telemetry.
- **Legacy UI Consolidation (`3eea7db`):** Replaced superseded v0.8 shell/wizard components (`EmergencyHeader`, `BefastWizard`, `HomeScreen`, `PreferencesSheet`, `IntroSplash`, `BrandLogo`, etc.) with Prana 108 equivalents (`TopChrome`, `BottomDock`, `PranaHome`, `PranaTriageWizard`, `SettingsSheet`, `LaunchSplash`, `PranaLogo`).
- **Verification & Documentation Sync:** Expanded Vitest suite to **`34` files (`192` passing tests)**, updated Playwright E2E to **`14` cases (`7` specs × `2` viewports: `360×800`, `360×640`)**, fixed Vitest 5 JSON report parsing in `scripts/check-docs.mjs`, and synced all documentation (`README.md`, `PRIVACY.md`, `SECURITY.md`, `MEDICAL_DISCLAIMER.md`, `docs/*`).

## [0.8.0] - 2026-12-08

### Added

- `src/components/IntroSplash.tsx`: centered animated Lifeline ECG stroke draw-in splash (`~1.05s`) with smooth exit into Calm Home, 1-tap `Skip intro`, auto-bypass when reduced motion is active, and unobstructed sticky `108` header from frame 0.
- `src/components/HomeScreen.tsx`: redesigned Calm Home screen with directional Hero CTA (`Start 60-second check` or `Resume check (Step X of 5)` / `Start fresh check` mid-wizard), frosted trust pills, 3-step summary, interactive `B·E·F·A·S·T` sign explorer, and inline clinical trust disclosure.
- `src/components/PreferencesSheet.tsx`: unified accessible bottom-sheet modal (`Escape` + `Tab` focus trap + backdrop close) consolidating Light/Dark theme, Reduced Motion toggle, Haptics toggle, and BE-FAST Guide behind a single clean bottom `Preferences` trigger.
- `src/hooks/useReducedMotionPref.ts` + `src/components/ReduceMotionToggle.tsx`: OS `prefers-reduced-motion` + persistent `befast_reduce_motion` toggle syncing `data-reduce-motion` on `<html>`.
- `src/hooks/viewTransition.ts`: native `document.startViewTransition` wrapper with CSS crossfade fallback (`view-transition-fallback`) and reduced-motion bypass.
- `public/fonts/noto-sans-devanagari-{regular,bold}.woff2`, `public/pwa-icon-{192x192,512x512}.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon-180x180.png`, `public/favicon-*.png`, `public/og-image.png`.
- `src/hooks/motionHooks.test.tsx` (`4` tests) + Playwright E2E specs `11`–`14` (`14` specs × `2` viewports = `28` cases).

### Changed

- Unified 2026 Vital Teal clinical design system (`src/index.css`, `.glass-surface`, `.clinical-card`, hairline borders, and `:root` rem alignment with `20px` body typography) across Home, Wizard, Escalation, Hospital Finder, Monitor, and Stroke Passport.
- Updated `public/icon.svg`, `public/brand/logo-{icon,mono,primary,wordmark}.svg`, and inline theme-adaptive `BrandLogo.tsx` with cohesive Vital Teal Lifeline artwork and `108` badge.
- Added quick-jump pills (`Hospitals` / `QR Passport`) below `EscalationHero`, frozen `recordedAt` timestamp in `StrokePassportCard`, previous-answer highlight & double-tap guard in `BefastWizard`, and intro-gated offline toast timer in `usePwaLifecycle`.
- Version bump `0.7.0` → `0.8.0`; release notes added at `docs/releases/v0.8.0.md`.

## [0.7.0] - 2026-12-08

### Added

- `src/hooks/useGeolocation.ts` (+ 20 tests): progressive coarse→refine geolocation with a bounded 12s refine window (no hard 4s fail), secure-context + Permissions API checks, distinct `denied`/`unavailable`/`timeout`/`insecure`/`unsupported` states, manual city override, retry, and watch cleanup.
- `src/data/locations.ts` / `src/data/locations.json`: India state/district/city catalog (36 states/UTs, 120+ cities), instant trilingual (en/hi/mr) search, last-city persistence, optional Pune locality chips; Pune is the only city with `hasHospitalData`.
- `src/components/location/CitySearch.tsx` (+ 4 tests): single-field city search with district/state subtitles, empty-state, recent-city chip, and Pune chip.
- `src/components/HospitalFinder.tsx` rewrite: replaces the Pune locality `<select>` and `useStrokeLocation` (4s hard fail) with city search + progressive GPS; `coarse`/`refined` notices, `Approximate` badge, frozen card order across GPS refinement, and an explicit no-coverage state offering `108` only for cities without verified hospital data.
- `src/components/hospital/HospitalCard.tsx`: `Approximate` badge for coarse GPS fixes.
- `src/engine/hospitalRanker.ts`: `city` mode, `maxRadiusKm` coverage guard (default 75 km), `stableOrder` option; `cityId`/`stateCode`/`districtCode` metadata on hospital records.
- `src/data/i18n.json` / `src/data/i18n.ts`: GPS state notices, city search keys, and no-coverage `108` copy in en/hi/mr.
- 14 new component/hook tests; 122 Vitest tests across 22 files (coverage thresholds 95/87/95/95 all passing); 20 Playwright e2e cases (10 specs × 2 viewports).

### Changed

- `rankHospitals()` gains `LocationInput.city` mode and `RankHospitalsOptions` (`maxRadiusKm`, `stableOrder`).
- Removed `src/hooks/useStrokeLocation.ts` / `useStrokeLocation.test.ts` and the deprecated `gpsHardTimeout` constant.
- Version bump `0.6.0` → `0.7.0` in `package.json`; release notes added at `docs/releases/v0.7.0.md`.

## [0.6.0] - 2026-12-06

### Added

- Haptics (`src/utils/haptics.ts`), live Last-Known-Well elapsed timer chip, dismissible `beforeinstallprompt` install banner + offline-ready toast, `Copy summary` clipboard action with `aria-live` announcement, skeleton distance placeholders, geolocation-denied & storage-unavailable states, `prefers-contrast: more` rules, and non-blocking CSS shell fade-in (`8119b0a`).
- Playwright e2e regression suite (`9` specs × `2` viewports = `18` cases) and duplicate-phone warning (`BUG-012`) in `scripts/validate-hospitals.mjs` (`b27ee58`).
- Threat model (`docs/threat-model.md`), deployment headers (`public/_headers`, `docs/deployment.md`), license inventory (`docs/licenses.md`), and CycloneDX SBOM (`docs/sbom.json`) (`SEC-001`, `SEC-005`, `dd2155a`).
- Localized (`en`/`hi`/`mr`) privacy notice on the Stroke Passport share card (`SEC-004`, `dd2155a`).
- Security unit test suite (`src/utils/security.test.ts`) covering sanitizers, `localStorage` tampering, CSP directives, and dangerous API scans (`SEC-001`–`SEC-006`, `dd2155a`).
- Complete documentation & governance suite (`README.md`, `docs/JUDGES.md`, `docs/SUBMISSION.md`, `docs/architecture.md`, `docs/clinical-basis.md`, `docs/accessibility.md`, `docs/testing.md`, `docs/data-sources.md`, `docs/i18n-guide.md`, `docs/known-issues.md`, `docs/traceability.md`, `docs/adr/`, `docs/releases/v0.6.0.md`, `LICENSE`, `SECURITY.md`, `PRIVACY.md`, `MEDICAL_DISCLAIMER.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CODEOWNERS`, `SUPPORT.md`, `CITATION.cff`, `llms.txt`), CI/Release GitHub Actions workflows (`.github/workflows/ci.yml`, `.github/workflows/release.yml`), `scripts/check-docs.mjs`, Playwright `360×800` screenshots, and Lighthouse report (`Performance 99`, `Accessibility 100`, `Best Practices 100`, `SEO 82`).

### Changed

- Visual design system (`docs/design-system.md`, `95b9c66`): semantic light and dark color tokens in `src/index.css` (`>= 4.5:1` text and `>= 3:1` UI WCAG AA contrast, verified by `src/utils/themeTokens.test.ts`), self-hosted `Inter` variable font (`public/fonts/inter-var-latin.woff2`, precached offline), `<= 72px` sticky header with segmented `EN | हि | म` switcher, 5-step `B E F A S` progress bar, inline SVG step illustrations, tactile answer cards, red Escalation hero card with primary `Call 108 now` CTA and sign chips, calm green Monitor card, and global `prefers-reduced-motion: reduce` support.

### Security

- Enforced strict Content Security Policy in `index.html` and HTTP header templates without `'unsafe-eval'` or script/style `'unsafe-inline'` (`SEC-001`, `dd2155a`).
- Hardened `localStorage` parsing with strict schema validation and added control-character stripping + length caps + URI sanitization (`tel:`, `sms:`, `wa.me`, Google Maps) (`SEC-002`, `SEC-003`, `dd2155a`).
- Added `.nvmrc`, `engines`, `audit:prod`, and applied non-breaking `npm audit fix` (`SEC-005`, `dd2155a`).

## [0.5.0] - 2026-12-06

### Added

- Multi-key localized `areas` array in `src/data/hospitals.json` (`hadapsar` + `magarpatta` on Noble Hospitals, `hadapsar` on Sahyadri Hadapsar) and locale-sorted `getLocalizedAreaOptions()` in `src/data/hospitals.ts` (`BUG-004`).
- Prebuild dataset validation script `scripts/validate-hospitals.mjs` wired to `npm run prebuild` (`validate:hospitals`).
- Hospital phone/coordinate verification log `docs/data-verification.md` (including open `BUG-012`).
- `CHANGELOG.md` and `docs/bug-log.md`, plus `package.json` version bump from `0.1.0` to `0.5.0`.
- Unit and component tests in `src/data/hospitals.test.ts` and `src/components/HospitalFinder.test.tsx`.

### Changed

- `rankHospitals()` in `src/engine/hospitalRanker.ts` area-match check now matches both `hospital.area` and `hospital.areas[].key` (`BUG-004`).
- `speakPrompt()` in `src/utils/tts.ts` now invokes `speechSynthesis.speak()` synchronously from the pre-warmed voice cache without awaiting `voiceschanged` inside the tap handler (`BUG-011`).
- Replaced `"अंग्रेज़ी (English)"` with `"अंग्रेज़ी"` in `src/data/i18n.json`.

## [0.4.0] - 2026-12-06

### Added

- Visually hidden mounted-once `aria-live="polite"` region in `src/App.tsx` announcing step transitions and outcomes (`BUG-008`).
- `documentTitle` i18n keys and `document.documentElement.lang` / `document.title` syncing in `src/App.tsx` (`BUG-010`).
- Devanagari hospital/area transliterations (`name_hi`, `name_mr`) and `docs/translation-review.md` (`BUG-006`).
- Honest TTS voice resolution (`waitForTtsResolution` with 1s `voiceschanged` cap, per-language cache, cleanup, `aria-disabled` Listen state, and localized fallback note) (`BUG-009`).
- Accessibility and TTS unit tests (`src/App.accessibility.test.tsx` with `vitest-axe`, `src/utils/tts.test.ts`).

### Fixed

- Focus management on wizard step transitions (Next/Back) and Escalation/Monitor `<h1>` headings without stealing focus on initial load or language switch (`BUG-008`).
- `QRCodeSVG` missing accessible name (`svg-img-alt`) via `title` and `aria-label` (`BUG-010`).

## [0.3.0] - 2026-12-06

### Added

- Pure `buildPassportPayload(input, now)` in `src/utils/passport.ts` shared across QR, WhatsApp, and SMS (`BUG-002`).
- Versioned storage `befast.passport.v2` with automatic migration from legacy `befast_stroke_passport_v1` and localized confirmation banner (`Yes, use` / `Clear`) (`BUG-002`).
- Unit and component tests in `src/utils/passport.test.ts` and `src/components/StrokePassportCard.test.tsx`.

### Fixed

- Eliminated stale `lastKnownWell`, `createdAtIso`, and unconfirmed clinical fields leaking into new triage episodes (`BUG-002`).
- Shortened `"Unknown"` Blood Thinners option to `"Not sure"` with wrapping layout (`BUG-003`).

## [0.2.0] - 2026-12-06

### Fixed

- Sticky `tel:108` `EmergencyHeader` scrolling off-screen by replacing `overflow-x-hidden` with `overflow-x-clip` (`BUG-001`).
- Compacted sticky header to `<= 72px` with `env(safe-area-inset-top)` and `viewport-fit=cover` (`BUG-001`).
- Tightened `BefastWizard` vertical spacing so Step 1 `Yes`, `Not Sure`, and `No` buttons all fit above `640px` without scrolling (`BUG-007`).
- Shortened area `<select>` default label (`"All areas"`) with `truncate text-ellipsis` (`BUG-005`).

## [0.1.0] - 2026-12-06

### Added

- Initial MVP build tested in adversarial mobile QA: 5-step BE-FAST wizard, 1,024-combination pure TypeScript decision engine, offline Pune hospital ranker, QR Stroke Passport, multilingual (`en`/`hi`/`mr`) TTS, and Workbox PWA precaching.
