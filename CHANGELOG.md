# Changelog

All notable changes to the **BE-FAST Stroke Triage & Pune Hospital Finder PWA** (`projects/befast-pwa`) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Tagging Scheme Note:** Earlier repository tags (`demo-ready`, `v1.0-mvp`, `v1.0.1-mvp`, `v1.0.2-mvp`) belong to earlier hackathon kit milestones and are preserved unchanged. `0.x` (`v0.2.0`–`v0.6.0`) is the active semantic versioning scheme for `projects/befast-pwa`.

## [Unreleased]

### Changed

- Upgraded toolchain and runtime dependencies to latest compatible versions: Vite (`8.4.2`), `@vitejs/plugin-react` (`6.3.1`), `vite-plugin-pwa` (`2.0.0`), Vitest (`5.1.2`), `@vitest/coverage-v8` (`5.1.2`), TypeScript (`6.0.3`), `typescript-eslint` (`8.75.0`), Tailwind CSS (`4.3.5`), `lucide-react` (`1.91.0`), `react`/`react-dom` (`19.3.1`), `@playwright/test` (`1.66.0`), and `jsdom` (`31.3.0`), eliminating critical/high dev-dependency advisories.
- Added `src/vite-env.d.ts` (`vite/client` types for TypeScript 6 side-effect CSS imports), updated `tsconfig.json` target/lib to `ES2023`, and excluded `**/*.d.ts` from `vitest.config.ts` coverage.
- Hardened `src/engine/hospitalRanker.ts` to reuse `buildSafeMapsUrl`, `buildSafeTelUri`, `buildSafeWhatsAppUrl`, and `buildSafeSmsUrl`, and guarded `navigator.serviceWorker?.ready` in `src/hooks/usePwaLifecycle.ts`.
- Added `id`, `scope`, and `dir` metadata to the PWA manifest in `vite.config.ts`, expanded Vitest suite to `131` tests (`>95%` coverage), and synced `docs/sbom.json`, `docs/licenses.md`, and docs.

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
