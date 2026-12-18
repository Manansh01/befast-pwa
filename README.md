# Prana 108 — Golden Hour Emergency Care

**Offline-first Pan-India Golden Hour emergency PWA (`neuro`, `cardiac`, `airway`, `trauma`) with unobstructed `108` / `112` / `1033` escalation, `307`-city capability-matched hospital routing, synthesized `110 BPM` CPR & choking coaches, ABDM QR Passport, and optional Supabase + Gemini triage assistance in English, Hindi, and Marathi.**

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F172A.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.0.0-E02438.svg)](CHANGELOG.md)
[![Vitest](https://img.shields.io/badge/Vitest-195%20tests%20%2F%2034%20files-16A34A)](docs/testing.md)
[![Playwright](https://img.shields.io/badge/Playwright-16%20cases%20%288x2%29-16A34A)](docs/testing.md)

> **Emergency Triage-Awareness Aid Only:** This app is not a medical diagnosis or regulated medical device. Always prioritize calling **108** in an emergency. See [MEDICAL_DISCLAIMER.md](MEDICAL_DISCLAIMER.md).

---

## The problem

During critical Golden Hour emergencies in India—acute stroke (`~1.9–2.0M` neurons lost per minute, [Saver, _Stroke_ 2006](https://pubmed.ncbi.nlm.nih.gov/16339467/); BE-FAST cuts missed strokes from `14.1%` to `4.4%`, [Aroor et al., _Stroke_ 2017](https://pubmed.ncbi.nlm.nih.gov/28082668/)), cardiac arrest, silent choking, or major trauma—bystanders lose minutes to panic, poor connectivity, language barriers, harmful first-aid myths, and "transfer-trap" hospital guesswork.

---

## The solution

**Prana 108** (`v1.0.0`) runs deterministically offline for zero-latency emergency action while pairing cleanly with an optional Supabase (`ap-south-1`) + Gemini AI backend:

- **Zero-Gating Emergency Core (Invariant I3):** `tel:108`, `tel:112`, `tel:1033`, all 4 guided triage flows, CPR/Choking/Trauma coaches, offline `IndexedDB` (`prana108_db`) Hospital Finder, and the Flip-to-Doctor ABDM QR Passport work without logins, Phone OTP, GPS, or internet connectivity.
- **4 Flagship Pure TypeScript Algorithms:**
  - **PCDM** (`src/lib/pcdm.ts`): Multi-category (`neuro`, `cardiac`, `airway`, `trauma`) decision engine preserving all `1,024` BE-FAST states (`781` positive / `211` unsure / `32` low-suspicion) plus AHA/ASA acute windows and explicit `STOP — DO NOT` guards.
  - **GH-CWR** (`src/engine/gh-cwr.ts`): Capability-window hospital router matching patient urgency/time window to facility tiers (`stroke_center`, `thrombectomy_24x7`, `cath_lab_24x7`, `respiratory_icu`, `trauma_level_1`) with `PM-JAY` and govt-ER preferences.
  - **CMP-SFL** (`src/engine/cmp-sfl.ts`): Conservative trilingual (`en`/`hi`/`mr` + Hinglish) symptom lattice with `enforceMonotonicSafetyFloor` ensuring AI priors can raise acuity without ever suppressing deterministic red flags.
  - **HV-Trust** (`src/engine/hv-trust.ts`): Split-authority hospital verification consensus (`er_verified`, `community_confirmed`, `flagged_stale`) and anti-swatting anomaly/cooldown engine.
- **Interactive Coaches (`LiveCoachView.tsx`):** Synthesized Web Audio `110 BPM` CPR metronome (`0` MP3 files), infant vs. adult choking guide (blocking Heimlich on infants under 1), and arterial bleed/tourniquet logger.
- **Pan-India Registry & Cloud Pre-Alert (`Supabase ap-south-1`):** `332` seed hospitals mapped across `307` Indian cities (`287` districts, `36` States/UTs) synced to `IndexedDB`, OTP-gated in-app Hospital Add/Verify Hub (`HospitalHubModals.tsx`), `/er-desk` bay-acknowledgment console (`ErDeskView.tsx`), and server-side **Gemini `gemini-3.5-flash-lite`** classification (`triage-assist`) under a hard `2200ms` server / `2500ms` client fallback cap.

---

## How it works

### Emergency Decision & Routing Architecture

```mermaid
flowchart TD
    A["PranaHome: HOLD 3s EMERGENCY / 2x2 Bento / Symptom Box"] --> B["CMP-SFL Offline Lattice + Optional Gemini triage-assist (<=2.5s)"]
    B --> C["PranaTriageWizard: Alone Check + Category Signs (neuro / cardiac / airway / trauma)"]
    C --> D{"evaluatePCDM(): Offline Deterministic Matrix"}
    D -->|"Unresponsive / Arrest / Silent Choking / Massive Bleed"| E["LiveCoachView: 110 BPM CPR / Choking / Tourniquet + 108"]
    D -->|"Positive or Unsure Red Flag (Conservative I1/I2)"| F["EmergencyEscalationView: STOP Warnings + 108 Script + Beacon + ABDM QR"]
    D -->|"No Critical Flags Reported"| G["Monitor View + Call 108 Anytime"]
    F --> H["GH-CWR Ranker over IndexedDB prana108_db (307 Cities / 332+ Hospitals)"]
    F -->|"OTP-Verified Caller"| I["/er-desk Live Pre-Alert + HV-Trust Anti-Swatting"]
```

### Offline-First + Optional Cloud Architecture

```mermaid
flowchart LR
    SW["Workbox Service Worker (dist/sw.js)"] -->|"Precaches 41 entries (1284.74 KiB)"| UI["React 19 + Tailwind v4 UI"]
    UI --> ENG["Pure TS Engines: PCDM, GH-CWR, CMP-SFL, HV-Trust"]
    UI --> IDB["Browser IndexedDB (prana108_db) + localStorage (DPDP controls)"]
    UI -->|"Online <=2.5s only"| SB["Supabase ap-south-1: hospitals-sync, pre-alert, triage-assist (Gemini 3.5 Flash-Lite)"]
    UI -->|"Explicit user tap"| EXT["tel:108 / 112 / 1033 / WhatsApp / SMS / Google Maps"]
```

> Detailed algorithm flowcharts and sequence diagrams for **PCDM**, **GH-CWR**, **CMP-SFL**, **HV-Trust**, and **`/er-desk` Pre-Alert** are in [docs/architecture.md](docs/architecture.md#system--algorithm-architectures).

---

## Screen Walkthrough (`360×800` Mobile PWA)

|                              Home & `HOLD 3s`                               |                                     Neuro Triage (`EN`)                                      |                                    `110 BPM` CPR Coach                                    |                                       Emergency Escalation                                        |
| :-------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/home-en.png" alt="Prana 108 Home" width="180" /> | <img src="docs/screenshots/wizard-en.png" alt="Prana 108 Neuro Triage Wizard" width="180" /> | <img src="docs/screenshots/coach-en.png" alt="Prana 108 110 BPM CPR Coach" width="180" /> | <img src="docs/screenshots/escalation-en.png" alt="Prana 108 Emergency Escalation" width="180" /> |

|                                   `307`-City Hospital Hub                                   |                                           Flip-to-Doctor ABDM QR                                           |                                 `/er-desk` Live Console                                  |                             Hindi (`hi`) & Marathi (`mr`)                             |
| :-----------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------: |
| <img src="docs/screenshots/hospitals-en.png" alt="Prana 108 Hospital Finder" width="180" /> | <img src="docs/screenshots/passport-en.png" alt="Prana 108 Flip-to-Doctor ABDM QR Passport" width="180" /> | <img src="docs/screenshots/erdesk-en.png" alt="Prana 108 ER Desk Console" width="180" /> | <img src="docs/screenshots/wizard-hi.png" alt="Prana 108 Hindi Triage" width="180" /> |

---

## Tech stack

- **UI & Build:** React 19 (`19.3.1`), TypeScript 6 (`strict: true`), Vite `8.4.2`, Tailwind CSS `4.3.5`, Vercel SPA/PWA config (`vercel.json`)
- **Offline PWA & Fonts:** `vite-plugin-pwa` `2.0.0` (Workbox `generateSW`), self-hosted `Plus Jakarta Sans`, `JetBrains Mono`, `Inter`, and `Noto Sans Devanagari` (`public/fonts/*.woff2`)
- **Client Storage & Telemetry:** Browser `IndexedDB` (`prana108_db`), Web Audio API metronome, `window.speechSynthesis`, `lucide-react`, `qrcode.react` (`QRCodeSVG`)
- **Backend & AI (`Supabase ap-south-1`):** PostgreSQL + RLS + Phone Auth OTP, Deno Edge Functions (`hospitals-sync`, `hospital-submit`, `hospital-verify`, `pre-alert`, `triage-assist`), Google Gemini `gemini-3.5-flash-lite` (server-side secret only)
- **Testing & QA:** Vitest `5.1.2`, React Testing Library, `vitest-axe`, Playwright Chromium `1.66.0`

---

## Quick start

```bash
npm ci
npm run dev       # Local dev server
npm run build     # Runs validate-hospitals.mjs + Vite PWA build -> dist/
npm run preview   # Serve dist/ on http://localhost:4173
```

See [docs/deployment.md](docs/deployment.md) for Vercel deployment (`vercel.json` + public `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` setup).

---

## Verify everything

```bash
npm run verify
```

Runs sequentially:

1. `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.test.json --noEmit`)
2. `npm run lint` (`eslint .` — flat config with `typescript-eslint`, `react-hooks`, `jsx-a11y`, and XSS/`eval` bans)
3. `npm run format:check` (`prettier --check .`)
4. `npm run test:coverage` (`vitest run --coverage` — **`195` passing tests across `34` files**, enforcing `82/75/78/82` thresholds)
5. `npm run build` (`scripts/validate-hospitals.mjs` + Vite + Workbox SW -> `46` precache entries, `1294.77 KiB`)
6. `npm run test:e2e` (Playwright Chromium across `360×800` and `360×640` — **`16` cases = `8` specs × `2` viewports**)
7. `npm run check:docs` (`scripts/check-docs.mjs` — verifies links, layer counts, baseline Lighthouse parity, and placeholders)

Additional check: `npm run audit:prod` (`npm audit --omit=dev --audit-level=high` — `0` vulnerabilities).

---

## Accessibility, Privacy & Safety

- **Clinical & UI Ergonomics:** High-contrast Daylight Clinical & Matte Graphite themes (`src/utils/themeTokens.test.ts`), `>= 18px` body/question text, `>= 48px × 48px` touch targets, `@media (prefers-reduced-motion: reduce)`, single `aria-live="polite"` step announcements, and `vitest-axe` **0 violations** (`src/App.accessibility.test.tsx`).
- **Privacy & Security (DPDP Act 2023):** Strict CSP (`connect-src 'self' https://*.supabase.co wss://*.supabase.co`), salted HMAC `phone_hash` audit records (`30`-day purge), 1-tap JSON local export + double-tap device wipe in `PrivacyNoticeModal.tsx`, Good Samaritan protections in `RightsModal.tsx`, and zero client-bundled AI/service keys. Details: [PRIVACY.md](PRIVACY.md) | [SECURITY.md](SECURITY.md) | [docs/threat-model.md](docs/threat-model.md).

---

## Testing & Performance Snapshot

| Layer / Metric                                       | Coverage / Measured Result                                                                                                            | Status           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| TypeScript + ESLint + Prettier                       | Strict TS + React Hooks + JSX A11y + Security rules                                                                                   | **PASS**         |
| Dataset validator (`scripts/validate-hospitals.mjs`) | Pune `10` hospitals (`BUG-012` warning) + Pan-India `332` facilities across `307` cities / `36` States & UTs                          | **PASS**         |
| **Vitest (`34` files)**                              | PCDM (`1,024` states), GH-CWR, CMP-SFL, HV-Trust, `pranaDb`, backend offline contracts, M1–M4 UI flows, `vitest-axe`                  | **195/195 PASS** |
| **Playwright Chromium (`360×800` & `360×640`)**      | `8` specs × `2` viewports covering LaunchSplash, Neuro/All-No, Passport Flip, 307-city Hub, Coach + `/er-desk` login gate, Offline    | **16/16 PASS**   |
| Production PWA Build (`npm run build`)               | Entry JS `372.32 kB` (`92.91 kB` gzip), Lazy Passport `18.22 kB`, CSS `48.88 kB`; Precache `46` entries (`1294.77 KiB`)               | **PASS**         |
| Baseline Lighthouse (`v0.8.0` capture)               | Performance **`99`**, Accessibility **`100`**, Best Practices **`100`**, SEO **`82`** ([report](docs/reports/lighthouse.report.html)) | Baseline logged  |

---

## Project structure

```text
befast-pwa-submit/
├── docs/                  # Architecture, ADRs, testing, traceability, bug log, release notes
├── e2e/                   # Playwright e2e tests (360x800, 360x640)
├── public/                # Icons, self-hosted fonts/*.woff2, _headers
├── scripts/               # validate-hospitals.mjs, ingest-india-hospitals.mjs, check-docs.mjs
├── supabase/              # SQL RLS migration + 5 Edge Functions (incl. Gemini triage-assist)
├── vercel.json            # Vite SPA /er-desk rewrite, CSP, and SW no-cache headers
└── src/
    ├── components/        # brand/, home/, shell/, triage/, coaches/, symptom/, hospital/, erdesk/, passport/
    ├── data/              # indiaHospitals.json (332), hospitals.json (10), locations.json (307 cities), i18n/copy
    ├── db/                # pranaDb.ts (IndexedDB prana108_db)
    ├── engine/            # gh-cwr.ts, cmp-sfl.ts, hv-trust.ts, triageEngine.ts, hospitalRanker.ts
    ├── hooks/             # useGeolocation, usePwaLifecycle, useReducedMotionPref, useTheme, useWakeLock
    ├── lib/               # pcdm.ts
    ├── services/          # supabaseClient.ts, syncEngine.ts, triageAssistClient.ts
    ├── types/             # emergency.ts, hospital.ts, location.ts, passport.ts, prealert.ts, stroke.ts
    └── utils/             # tts.ts, metronome.ts, passport.ts, medicalProfile.ts, haptics.ts, security tests
```

---

## Documentation index

- **Architecture & Decisions:** [docs/architecture.md](docs/architecture.md) | [docs/adr/](docs/adr/0001-pwa-offline-first.md) | [docs/design-system.md](docs/design-system.md)
- **Clinical & Data:** [docs/clinical-basis.md](docs/clinical-basis.md) | [docs/data-sources.md](docs/data-sources.md) | [docs/data-verification.md](docs/data-verification.md)
- **Accessibility & i18n:** [docs/accessibility.md](docs/accessibility.md) | [docs/i18n-guide.md](docs/i18n-guide.md) | [docs/translation-review.md](docs/translation-review.md)
- **Security & Operations:** [docs/threat-model.md](docs/threat-model.md) | [docs/deployment.md](docs/deployment.md) | [docs/testing.md](docs/testing.md) | [docs/known-issues.md](docs/known-issues.md)
- **Records & Judging:** [docs/traceability.md](docs/traceability.md) | [docs/bug-log.md](docs/bug-log.md) | [CHANGELOG.md](CHANGELOG.md) | [docs/releases/v1.0.0.md](docs/releases/v1.0.0.md) | [docs/JUDGES.md](docs/JUDGES.md) | [docs/SUBMISSION.md](docs/SUBMISSION.md)
- **Governance:** [LICENSE](LICENSE) | [SECURITY.md](SECURITY.md) | [PRIVACY.md](PRIVACY.md) | [MEDICAL_DISCLAIMER.md](MEDICAL_DISCLAIMER.md) | [CONTRIBUTING.md](CONTRIBUTING.md) | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | [CODEOWNERS](CODEOWNERS) | [SUPPORT.md](SUPPORT.md) | [CITATION.cff](CITATION.cff)

---

## License

Licensed under the [MIT License](LICENSE).
