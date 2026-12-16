# BE-FAST Stroke Check

**Offline-first, zero-backend stroke triage-awareness PWA with instant `108` escalation, Pune hospital distance ranking, and local QR Stroke Passport in English, Hindi, and Marathi.**

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F172A.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-0.8.0-0F172A.svg)](CHANGELOG.md)
[![Vitest](https://img.shields.io/badge/Vitest-131%20tests%20%2F%2023%20files-16A34A)](docs/testing.md)
[![Playwright](https://img.shields.io/badge/Playwright-28%20cases%20%2814x2%29-16A34A)](docs/testing.md)

> **Triage-Awareness Aid Only:** This app is not a medical diagnosis or medical device. See [MEDICAL_DISCLAIMER.md](MEDICAL_DISCLAIMER.md).

---

## The problem

In acute ischemic stroke, an estimated ~1.9–2.0 million neurons are lost every minute without treatment ([Saver, _Stroke_ 2006](https://pubmed.ncbi.nlm.nih.gov/16339467/)). Traditional FAST screening misses ~14.1% of acute strokes—often balance or vision symptoms—compared with 4.4% when **Balance** and **Eyes** are added (`BE-FAST`, [Aroor et al., _Stroke_ 2017](https://pubmed.ncbi.nlm.nih.gov/28082668/)).

During an emergency in India, bystanders often face panic, low-connectivity mobile zones, unfamiliarity with English medical terms, and delays communicating symptom-onset time or blood-thinner status to emergency responders.

---

## The solution

**BE-FAST Stroke Check** is a zero-backend Progressive Web App built for low-end Android phones (`360px` width) that runs completely offline after first visit:

- Walks bystanders through all **5 BE-FAST domains** (`Balance`, `Eyes`, `Face`, `Arm`, `Speech`) in plain **English, हिन्दी, or मराठी**.
- Keeps a red **`108` ambulance call button** sticky and unobstructed on every screen (`top >= 0`).
- Routes any `Yes` or conservative `Not Sure` sign to an **Emergency Escalation** view with nearest **Pune stroke hospitals** (progressive coarse→refine GPS, city search fallback) and a scannable **QR Stroke Passport** with live `Last known well` elapsed timer, clipboard copy, and WhatsApp/SMS share links.

---

## Key features

- **5-Step BE-FAST Wizard:** Segmented `B-E-F-A-S` progress bar, inline SVG domain illustrations, `Back` navigation, `aria-live="polite"` step announcements, and `tabIndex={-1}` heading focus management.
- **Sticky `108` Emergency Header:** `<= 72px` top bar (`tel:108`) + 3-way language control (`EN` | `हि` | `म`) staying visible across scrolling and focused inputs.
- **Honest Tap-Only Audio Readout & Haptics:** Pre-warmed `window.speechSynthesis` (`1s` `voiceschanged` cap) with Marathi-to-Hindi Devanagari disclosure and focusable `aria-disabled` empty-voice note; optional `navigator.vibrate` tap/escalation feedback disabled under `prefers-reduced-motion`.
- **Offline Pune Hospital Finder:** `10` Pune stroke centers (`Comprehensive` & `Primary`) sorted by Haversine distance (progressive coarse→refine GPS with non-shifting distance badges) or city search (bundled Pune results; cities without verified data show `108` no-coverage).
- **Emergency Stroke Passport:** Per-episode `Last known well` with live minute timer chip (never persisted), reload confirmation gate for semi-persistent fields (`befast.passport.v2`), `QRCodeSVG` in white quiet zone, `Copy summary` clipboard fallback, and sanitized `wa.me` / `sms:` links.
- **Semantic Light, Dark & High-Contrast UI:** Self-hosted `Inter` variable font (`47.1 KB`), WCAG AA verified light/dark color tokens, `@media (prefers-contrast: more)`, dismissible `beforeinstallprompt` banner (suppressed on step 1), and one-time offline-ready toast.

---

## Demo

- **Live URL:** https://befast-pwa-deploy.vercel.app/
- **Demo Video:** _Not recorded yet_

| Wizard (`en`)                                                                  | Wizard (`hi`)                                                                | Wizard (`mr`)                                                                  |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| ![BE-FAST Wizard Step 1 in English at 360x800](docs/screenshots/wizard-en.png) | ![BE-FAST Wizard Step 1 in Hindi at 360x800](docs/screenshots/wizard-hi.png) | ![BE-FAST Wizard Step 1 in Marathi at 360x800](docs/screenshots/wizard-mr.png) |

| Escalation & `108`                                                                               | Monitor (`All No`)                                                                         | Pune Hospital Finder                                                            | Stroke Passport & QR                                                                        |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![Emergency Stroke Escalation screen with sticky 108 header](docs/screenshots/escalation-en.png) | ![Calm Monitor screen when no BE-FAST signs are reported](docs/screenshots/monitor-en.png) | ![Pune Hospital Finder filtered to Hadapsar](docs/screenshots/hospitals-en.png) | ![Emergency Stroke Passport with QR code and share links](docs/screenshots/passport-en.png) |

---

## How it works

### Triage & Escalation Flow

```mermaid
flowchart TD
    A["App Shell + Sticky 108 Header (EN / HI / MR)"] --> B["5-Step BE-FAST Wizard: Balance -> Eyes -> Face -> Arm -> Speech"]
    B --> C{"All 5 steps collected: evaluateBefast()"}
    C -->|"Any 'Yes' (781/1024)"| D["EMERGENCY_ESCALATE (POSITIVE_SIGN_DETECTED)"]
    C -->|"No 'Yes' & >=1 'Not Sure' (211/1024)"| D2["EMERGENCY_ESCALATE (UNSURE_SIGN_CONSERVATIVE_ESCALATION)"]
    C -->|"All 'No' or Unanswered (32/1024)"| E["LOW_SUSPICION_MONITOR (Call 108 if any sign appears)"]
    D --> F["Pune Hospital Ranker (4s GPS or Area Fallback) + QR Stroke Passport"]
    D2 --> F
```

### Offline-First Architecture

```mermaid
flowchart LR
    SW["Workbox Service Worker (dist/sw.js)"] -->|"Precaches 10 assets (406.13 KiB)"| UI["React 19 + Tailwind v4 UI"]
    UI --> TE["Pure TS Triage Engine (1,024-state matrix)"]
    UI --> HR["Offline Haversine Ranker + hospitals.json"]
    UI --> PS["Passport Formatter + localStorage (befast.passport.v2)"]
    UI --> TTS["Web Speech API + Optional Haptics"]
    PS -->|"Explicit user tap only"| EXT["OS Dialer (tel:108) / SMS / WhatsApp / Google Maps"]
```

---

## Tech stack

- **UI & Build:** React 19, TypeScript 6 (`strict: true`), Vite 8, Tailwind CSS v4
- **Offline PWA:** `vite-plugin-pwa` v2 (Workbox `generateSW`), self-hosted `Inter` variable font (`public/fonts/inter-var-latin.woff2`)
- **Icons & QR:** `lucide-react` v1, `qrcode.react` (`QRCodeSVG`)
- **Testing & QA:** Vitest 5, React Testing Library, `vitest-axe`, Playwright Chromium, Lighthouse

---

## Quick start

```bash
npm ci
npm run dev       # Local dev server
npm run build     # Runs prebuild hospital validator + Vite PWA build
npm run preview   # Serve dist/ on http://localhost:4173
```

---

## Verify everything

```bash
npm run verify
```

Runs sequentially:

1. `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.test.json --noEmit`)
2. `npm run lint` (`eslint .` — flat config with `typescript-eslint`, `react-hooks`, `jsx-a11y`, and XSS/eval bans)
3. `npm run format:check` (`prettier --check .`)
4. `npm run test:coverage` (`vitest run --coverage` — **126 tests across 23 files**, enforcing `95/87/95/95` thresholds)
5. `npm run build` (`scripts/validate-hospitals.mjs` + Vite + Workbox SW)
6. `npm run test:e2e` (Playwright Chromium across `360×800` and `360×640` — **28 cases = 14 specs × 2 viewports**)
7. `npm run check:docs` (`scripts/check-docs.mjs` — verifies links, layer counts, Lighthouse parity, and placeholders)

Additional check: `npm run audit:prod` (`npm audit --omit=dev --audit-level=high` — `0` vulnerabilities).

---

## Safety design

- **Typography & Targets:** All visible text `>= 20px`; primary CTAs `22px` bold; all touch targets `>= 48px × 48px` with `>= 12px` spacing; `<= 2` CTAs per hospital card.
- **Always-Visible `108`:** `<a href="tel:108">` stays sticky at `top >= 0` on every screen without gating behind permissions, modals, or animations.
- **Conservative Routing:** Any `Not Sure` sign routes to `EMERGENCY_ESCALATE` (`211/1,024` states).
- **Offline-First & Zero External Calls:** `connect-src 'self'`, zero analytics, zero backend, and zero external CDNs.

---

## Accessibility

- Single `<h1>` per screen with `tabIndex={-1}` and `focus({ preventScroll: true })` on transitions.
- One mounted-once `aria-live="polite"` region announcing step changes, outcomes, and clipboard copy confirmation without stealing focus on load or language switch.
- Semantic light & dark contrast verified programmatically in `src/utils/themeTokens.test.ts` (`>= 4.83:1` text, `>= 4.76:1` UI borders) plus `@media (prefers-contrast: more)` and `@media (prefers-reduced-motion: reduce)`.
- `vitest-axe` passes with **0 violations** on Wizard and Escalation (`color-contrast` disabled in `jsdom`).
- See [docs/accessibility.md](docs/accessibility.md) for real-device TalkBack and device checks pending.

---

## Languages

- **English (`en`)**, **हिन्दी (`hi`)**, and **मराठी (`mr`)** driven from [src/data/i18n.json](src/data/i18n.json) + [src/data/i18n.ts](src/data/i18n.ts) (`satisfies` check) and [src/data/hospitals.json](src/data/hospitals.json).
- Pending native-speaker review tracked in [docs/translation-review.md](docs/translation-review.md) and [docs/i18n-guide.md](docs/i18n-guide.md).

---

## Privacy and security

- **Strict CSP** (`script-src 'self'`, `style-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`) in [index.html](index.html) and HTTP headers in [public/_headers](public/_headers).
- **Zero production audit vulnerabilities** (`npm run audit:prod`).
- Details: [PRIVACY.md](PRIVACY.md) | [SECURITY.md](SECURITY.md) | [docs/threat-model.md](docs/threat-model.md) | [docs/licenses.md](docs/licenses.md) | [docs/sbom.json](docs/sbom.json).

---

## Testing

| Layer                                                | Coverage                                                                                                                                                                                                                                                                                                        | Result           |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| TypeScript (`tsc --noEmit`)                          | Strict type checking (`noImplicitOverride`, `exactOptionalPropertyTypes`, isolated `@types/node` test scope)                                                                                                                                                                                                    | **PASS**         |
| ESLint + Prettier (`lint`, `format:check`)           | `typescript-eslint`, `react-hooks`, `jsx-a11y`, zero `any`/suppression/console rules                                                                                                                                                                                                                            | **PASS**         |
| Dataset validator (`scripts/validate-hospitals.mjs`) | 10 Pune hospitals, bounds, `+91` phones, `BUG-012` duplicate-phone warning                                                                                                                                                                                                                                      | **PASS**         |
| **Vitest (`23` files)**                              | 1,024-combo engine, Haversine ranker, passport `v2`, security, tokens, haptics, clipboard, LKW timer, hooks (`motionHooks`), `ErrorBoundary`, `HospitalFinder`, `EmergencyHeader`, `App` states, TTS, `vitest-axe`                                                                                              | **126/126 PASS** |
| **Playwright Chromium (`360×800` & `360×640`)**      | `14` e2e specs × `2` viewports (5-step flow, Monitor, sticky `tel:108`, `en`/`hi`/`mr` matrix, WCAG invariants, Passport staleness, SW offline reload, GPS refine-window timeout, city search/no-coverage, manual override while locating, IntroSplash/reduced-motion/ViewTransition, 0 console/network errors) | **28/28 PASS**   |

---

## Code quality

- **Strict TypeScript (`tsconfig.json`, `tsconfig.test.json`):** `strict`, `noUncheckedIndexedAccess`, `noImplicitAny`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. Zero `@ts-ignore`/`@ts-expect-error`, zero `any`, zero non-null assertions in `src/`.
- **Linting & Formatting:** `eslint.config.mjs` (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, plus `no-eval` / `no-restricted-syntax` banning `dangerouslySetInnerHTML` and `new Function`), `.prettierrc`, `.editorconfig`.
- **Coverage (`npm run test:coverage`):** **97.02% Statements**, **87.23% Branches**, **100% Functions**, **97.02% Lines** across `src/`, enforced by `vitest.config.ts` thresholds (`95/87/95/95`).
- **Commands:** `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:coverage`.

---

## Performance

Measured on `npm run build` (`vite build`) and headless Lighthouse against `http://localhost:4173` ([report](docs/reports/lighthouse.report.html)):

| Metric / Asset                                        | Measured Value                                                                          |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Entry JS (`dist/assets/index-*.js`)                   | `316.03 kB` (**`92.71 kB` gzipped**)                                                    |
| Lazy Passport (`dist/assets/StrokePassportCard-*.js`) | `34.05 kB` (**`10.69 kB` gzipped**, precached offline)                                  |
| CSS Bundle (`dist/assets/index-*.css`)                | `22.88 kB` (**`5.62 kB` gzipped**)                                                      |
| Precache (`dist/sw.js`)                               | `11` entries (`413.13 KiB`), including `inter-var-latin.woff2` (`47.1 KB`) & lazy chunk |
| Lighthouse Performance                                | **99** (`FCP 0.9 s`, `LCP 2.0 s`, `TBT 0 ms`, `CLS 0.015`)                              |
| Lighthouse Accessibility                              | **100**                                                                                 |
| Lighthouse Best Practices                             | **100**                                                                                 |
| Lighthouse SEO                                        | **82** (missing `<meta name="description">` and `robots.txt`)                           |

---

## Limitations and responsible use

- **Not a medical device:** Triage-awareness aid only ([MEDICAL_DISCLAIMER.md](MEDICAL_DISCLAIMER.md)).
- **Hospital data verification:** All `10` Pune hospital ER phones and coordinates (including `BUG-012`: shared `+912067215000` on `sahyadri-hadapsar` and `sahyadri-deccan`) require human verification in [docs/data-verification.md](docs/data-verification.md).
- **Real-device checks pending:** Android TalkBack pass, Marathi (`mr-IN` / `hi-IN`) TTS, `navigator.vibrate` haptics, Android Chrome install prompt, and sunlight dark/QR contrast check.
- **Known minor advisories:** Missing `<meta name="description">`, no `robots.txt`, and compact header `label-content-name-mismatch` (`A11Y-001`).

---

## Roadmap

- Native-speaker review of `hi`/`mr` copy ([docs/translation-review.md](docs/translation-review.md)) and ER phone/pin verification ([docs/data-verification.md](docs/data-verification.md)).
- Physical Android TalkBack, Samsung Internet, Marathi TTS, haptics, and install prompt verification.
- Add `<meta name="description">`, `robots.txt`, and PNG maskable icons (`192×192`, `512×512`) alongside `icon.svg`.
- Resolve `A11Y-001` (`label-content-name-mismatch` on compact `< 360px` header buttons).

---

## Project structure

```text
befast-pwa/
├── docs/                  # Architecture, ADRs, clinical basis, testing, traceability, release notes, screenshots, Lighthouse
├── e2e/                   # Playwright e2e tests (360x800, 360x640)
├── public/                # icon.svg, fonts/inter-var-latin.woff2, _headers
├── scripts/               # validate-hospitals.mjs, check-docs.mjs, capture-screenshots.mjs
└── src/
    ├── components/        # EmergencyHeader, BefastWizard, HospitalFinder, StrokePassportCard
    ├── data/              # hospitals.json, i18n.json, typed wrappers
    ├── engine/            # Pure TS triageEngine & hospitalRanker + 1,024-combo tests
    ├── hooks/             # useGeolocation (progressive coarse→refine fix), usePwaLifecycle, useWakeLock
    ├── types/             # stroke.ts
    └── utils/             # tts.ts, passport.ts, haptics.ts, unit & security tests
```

---

## Documentation index

- **Architecture & Decisions:** [docs/architecture.md](docs/architecture.md) | [docs/adr/](docs/adr/0001-pwa-offline-first.md) | [docs/design-system.md](docs/design-system.md)
- **Clinical & Data:** [docs/clinical-basis.md](docs/clinical-basis.md) | [docs/data-sources.md](docs/data-sources.md) | [docs/data-verification.md](docs/data-verification.md)
- **Accessibility & i18n:** [docs/accessibility.md](docs/accessibility.md) | [docs/i18n-guide.md](docs/i18n-guide.md) | [docs/translation-review.md](docs/translation-review.md)
- **Security & Operations:** [docs/threat-model.md](docs/threat-model.md) | [docs/deployment.md](docs/deployment.md) | [docs/testing.md](docs/testing.md) | [docs/known-issues.md](docs/known-issues.md)
- **Records & Judging:** [docs/traceability.md](docs/traceability.md) | [docs/bug-log.md](docs/bug-log.md) | [CHANGELOG.md](CHANGELOG.md) | [docs/releases/v0.6.0.md](docs/releases/v0.6.0.md) | [docs/JUDGES.md](docs/JUDGES.md) | [docs/SUBMISSION.md](docs/SUBMISSION.md)
- **Governance:** [LICENSE](LICENSE) | [SECURITY.md](SECURITY.md) | [PRIVACY.md](PRIVACY.md) | [MEDICAL_DISCLAIMER.md](MEDICAL_DISCLAIMER.md) | [CONTRIBUTING.md](CONTRIBUTING.md) | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | [CODEOWNERS](CODEOWNERS) | [SUPPORT.md](SUPPORT.md) | [CITATION.cff](CITATION.cff)

---

## License

Licensed under the [MIT License](LICENSE).

---

## Acknowledgements

- Clinical BE-FAST sensitivity evidence: Aroor, Singh, & Goldstein (_Stroke_ 2017, PMID `28082668`); Saver (_Stroke_ 2006, PMID `16339467`).
- Font: `Inter` (`@fontsource-variable/inter`, SIL Open Font License 1.1).
- Built with React, Vite, Tailwind CSS, `vite-plugin-pwa`, `lucide-react`, and `qrcode.react`.
