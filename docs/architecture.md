# Architecture

## Overview

**Prana 108 — Golden Hour Emergency Care** (`v1.0.0`) is an offline-first React 19 + TypeScript 6 Progressive Web App bundled with Vite 8 and `vite-plugin-pwa` (Workbox `generateSW`), backed optionally by **Supabase (`ap-south-1`)** for hospital delta sync, authenticated Phone OTP ER pre-alerts, community/ER hospital verification, and server-side **Gemini (`gemini-3.5-flash-lite`)** structured triage assistance.

All clinical evaluation, capability-window hospital sorting, symptom classification, synthesized CPR/choking coaching, and ABDM QR generation operate deterministically offline with a hard `<= 2.5s` timeout on optional cloud enhancements.

## Component, Service & Hook Map

- `src/App.tsx`: Root shell (`min-h-dvh`, `overflow-x-clip`, `.safe-main-bottom`), `LaunchSplash` reveal, `language`/`theme`/`haptics`/`reduceMotion` sync, `triageEpisodeId` isolation, `/er-desk` route handling, `ErrorBoundary`, and lazy-loaded `StrokePassportCard` (`Suspense`).
- `src/components/brand/`: `PranaLogo.tsx` (inline rounded-cap Heart-ECG SVG emblem + wordmark) and `LaunchSplash.tsx` (`7.5s` GPU-composited launch choreography with instant reduced-motion fallback and skip).
- `src/components/home/`: `PranaHome.tsx`, `HoldEmergencyButton.tsx` (`3s` press-and-hold transducer with instant fallback tap), and `CategoryIcon.tsx` (`neuro`, `cardiac`, `airway`, `trauma`).
- `src/components/shell/`: `TopChrome.tsx`, floating `BottomDock.tsx` (keeping `tel:108` unobstructed everywhere), `SettingsSheet.tsx`, `PrivacyNoticeModal.tsx` (DPDP Act 2023 controls), `RightsModal.tsx` (Good Samaritan legal notice), `OtpVerifySheet.tsx`, and `WalletIdModal.tsx`.
- `src/components/triage/`: `PranaTriageWizard.tsx` (Alone-caller alert check, adult/infant branching, symptom pre-fill) and `EmergencyEscalationView.tsx` (`STOP — DO NOT` warnings, `108` Dispatcher Script `+ 112/1033`, 1-Tap Family Beacon, `HospitalFinder`, and Passport).
- `src/components/coaches/LiveCoachView.tsx` & `src/utils/metronome.ts`: Synthesized Web Audio API `110 BPM` CPR pulse (`0` MP3 files), adult/infant choking branching, and arterial bleed/tourniquet logger.
- `src/components/symptom/SymptomAssistantSheet.tsx`: Hybrid `CMP-SFL` + optional `triage-assist` UI with conservative clarifier follow-ups (`yes` / `no` / `unsure`).
- `src/components/hospital/` & `src/components/HospitalFinder.tsx`: `HospitalCard.tsx` (GH-CWR rationale badges, `PM-JAY`/Govt tags, transfer-trap warnings) and `HospitalHubModals.tsx` (OTP-gated Add/Verify hospital submissions).
- `src/components/erdesk/ErDeskView.tsx`: Receiving hospital `/er-desk` bay-acknowledgment and false-alarm review console.
- `src/components/StrokePassportCard.tsx` + `src/components/passport/`: Patient QR + Flip-to-Doctor high-contrast ABDM Clinician view (`ABHA` ID, LKW, medical profile, sanitized `wa.me`/`sms:` shares).
- `src/db/pranaDb.ts` & `src/services/`: Browser `IndexedDB` (`prana108_db`), offline outbox synchronization (`syncEngine.ts`), Supabase gateway client (`supabaseClient.ts`), and Gemini proxy client (`triageAssistClient.ts`).

## Flagship Clinical & Trust Engines

- `src/lib/pcdm.ts` (**PCDM**): Pure `evaluatePCDM(input)` covering `neuro` (preserving all `1,024` BE-FAST states cleanly through `evaluateBefastCompat`), `cardiac`, `airway`, and `trauma` with universal arrest override and AHA/ASA acute windows.
- `src/engine/gh-cwr.ts` (**GH-CWR**): Capability-window effective-km scoring (`compositeScore`), transfer-trap detection, 2x rural reach-out, and `PM-JAY`/Govt tie-breakers.
- `src/engine/cmp-sfl.ts` (**CMP-SFL**): Deterministic trilingual (`en`/`hi`/`mr` + Hinglish) symptom fusion lattice with strict `enforceMonotonicSafetyFloor`.
- `src/engine/hv-trust.ts` (**HV-Trust**): Split-authority hospital verification scoring (`er_verified`, `community_confirmed`, `flagged_stale`) and anti-swatting strike/cooldown rules.

## Offline Strategy & Storage Model

- `vite-plugin-pwa` (`registerType: 'autoUpdate'`) precaches `41` build entries (`1284.74 KiB`, including self-hosted Latin + Devanagari fonts and lazy `StrokePassportCard` chunk) into `dist/sw.js`.
- **Per-episode (RAM only):** Wizard answers, `lastKnownWell`, LKW selection timestamp, and GPS coordinates.
- **`IndexedDB` (`prana108_db`):** Pan-India `332`-hospital replica (`307` cities / `36` States & UTs), district delta sync metadata, and offline queue (`pre_alerts`, hospital submissions/verifications, `/er-desk` demo alerts).
- **`localStorage`:** Language (`befast_language`), theme (`befast_theme`), haptics (`befast_haptics`), reduced motion (`befast_reduce_motion`), privacy notice (`prana_privacy_accepted_v1`), voice default (`prana_voice_coach_default`), Medical ID (`prana_medical_profile_v1`), reload-gated Passport (`befast.passport.v2`), and last city (`befast_last_city`).

---

## System & Algorithm Architectures

### 1. Offline-First PWA + Optional Cloud Architecture

```mermaid
flowchart LR
    SW["Workbox Service Worker (dist/sw.js)"] -->|"Precaches 41 entries (1284.74 KiB)"| UI["React 19 + Tailwind v4 UI"]
    UI -->|"Zero-gate 108 / 112 / 1033"| DIAL["Native OS Dialer / WhatsApp / SMS / Maps"]
    UI --> ENG["Pure TS Engines: PCDM, GH-CWR, CMP-SFL, HV-Trust"]
    UI --> IDB["Browser IndexedDB (prana108_db: 332+ hospitals, outbox)"]
    UI --> LS["localStorage (prefs, Medical ID, DPDP export/wipe)"]
    UI -->|"Online <= 2.5s timeout only"| SB["Supabase ap-south-1 (PostgreSQL + RLS + Phone OTP)"]
    SB --> EF1["Edge: hospitals-sync / hospital-submit / hospital-verify"]
    SB --> EF2["Edge: pre-alert -> /er-desk"]
    SB --> EF3["Edge: triage-assist -> Gemini 3.5 Flash-Lite (<= 2.2s)"]
```

### 2. Algorithm #1 — PCDM (`src/lib/pcdm.ts`)

`evaluatePCDM(input)` evaluates `neuro` (preserving all `1,024` BE-FAST combinations via `evaluateBefastCompat`), `cardiac`, `airway`, and `trauma` deterministically offline:

```mermaid
flowchart TD
    IN["PCDMInput: category, answers, alone, ageGroup, lkwMinutes"] --> ARR{"Unresponsive / Pulseless / Silent Choking / Massive Bleed?"}
    ARR -->|"Yes"| COACH["IMMEDIATE_COACH -> LiveCoachView (110 BPM CPR / Choking / Tourniquet) + 108"]
    ARR -->|"No"| SIGNS{"Any critical sign = 'yes' OR 'unsure'?"}
    SIGNS -->|"Yes (I1) or Unsure (I2)"| ESC["EMERGENCY_ESCALATE -> STOP Warnings + 108 Script + GH-CWR Hospitals + ABDM QR"]
    SIGNS -->|"All 'no'"| MON["LOW_SUSPICION_MONITOR -> Monitor View + Call 108 Anytime"]
```

### 3. Algorithm #2 — GH-CWR (`src/engine/gh-cwr.ts`)

`evaluateGHCWR()` prevents "transfer-trap" hospital routing by matching the patient's clinical urgency and Golden Hour window to verified facility capabilities (`inferHospitalCapabilities`), expanding rural search radius `2x` when needed, and applying `PM-JAY` / public ER tie-breakers:

```mermaid
flowchart TD
    REQ["Patient Coordinates / City + Clinical Category + LKW Window"] --> CAP["Filter & Tier-Match: stroke_center, thrombectomy_24x7, cath_lab_24x7, respiratory_icu, trauma_level_1"]
    CAP -->|"Capability Missing"| TRAP["Flag Transfer-Trap Penalty (Never recommend non-capable ER first)"]
    CAP -->|"Capable Facility"| DIST["haversineKm() + Effective-km Composite Score"]
    DIST -->|"Rural / Sparse Coverage"| EXP["2x Radius Reach-Out"]
    DIST --> TIE["Apply PM-JAY & Govt ER Tie-Breakers + HV-Trust Badge"]
    TIE --> OUT["Ranked Hospitals + Rationale Badges + Google Maps Universal URI"]
```

### 4. Algorithm #3 — CMP-SFL (`src/engine/cmp-sfl.ts`) + Monotonic AI Guard

`evaluateCMPSFL()` normalizes trilingual (`en`, `hi`, `mr`, plus Hinglish) symptom text locally, optionally merges server-side Gemini `triage-assist` priors within a `<= 2.5s` client timeout, and enforces `enforceMonotonicSafetyFloor`:

```mermaid
flowchart TD
    TXT["Free-Text Symptom Input (en / hi / mr / Hinglish)"] --> NORM["normalizeSymptomText() + Deterministic Lexicon"]
    NORM --> DET["Local Category & Red-Flag Score"]
    TXT -->|"Online only <= 2.5s"| AI["Supabase triage-assist (Gemini 3.5 Flash-Lite, 2200ms server cap)"]
    AI -->|"Timeout / Offline / Malformed"| FALL["Silent Deterministic Fallback"]
    AI -->|"Valid JSON Prior"| FLOOR["enforceMonotonicSafetyFloor(): AI can raise urgency, NEVER suppress a local red flag"]
    DET --> FLOOR
    FALL --> CLAR["Conservative Clarifier Follow-ups (yes / no / unsure) -> PCDM"]
    FLOOR --> CLAR
```

### 5. Algorithm #4 — HV-Trust (`src/engine/hv-trust.ts`) & `/er-desk` Pre-Alert Sequence

```mermaid
sequenceDiagram
    participant Caller as Bystander (Prana 108 PWA)
    participant IDB as IndexedDB (prana108_db)
    participant Auth as Supabase Phone OTP (+91)
    participant Edge as Edge: pre-alert & hospital-verify
    participant ER as Receiving /er-desk Console

    Note over Caller,IDB: Calling 108, Triage, Coaches & Hospital Search NEVER require OTP (I3)
    Caller->>Auth: Optional Phone OTP Verification (for ER Pre-Alert / Hospital Hub)
    Caller->>Edge: Submit Pre-Alert (hospitalId, category, LKW, ETA, salted phone_hash)
    Edge->>Edge: evaluatePreAlertSecurity() — HV-Trust anti-swatting & cooldown check
    alt Offline or <= 2.5s Timeout
        Caller->>IDB: Queue in offline outbox for syncEngine retry
    else Online & Accepted
        Edge->>ER: Persist pre_alerts + 30-day HMAC audit -> Live Bay Queue
        ER-->>Caller: Bay Acknowledged / Preparing Team
    end
```
