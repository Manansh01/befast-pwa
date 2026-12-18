# Hackathon Submission Copy & Demo Script

## Submission Fields

- **Project Title:** Prana 108 — Golden Hour Emergency Care
- **Tagline:** Offline-first 4-domain Golden Hour emergency PWA (`neuro`, `cardiac`, `airway`, `trauma`) with instant `108`/`112`/`1033` escalation, Pan-India `307`-city hospital routing, Supabase + Gemini AI triage assist, `/er-desk` pre-alert console, and Flip-to-Doctor ABDM QR Passport in English, Hindi, and Marathi.
- **Built With:** React 19, TypeScript 6, Vite 8, Tailwind CSS v4, `vite-plugin-pwa` (Workbox), `lucide-react`, `qrcode.react`, Browser `IndexedDB`, Supabase (`PostgreSQL` + Auth OTP + RLS + Edge Functions), Google Gemini (`gemini-3.5-flash-lite`), Vitest 5, `vitest-axe`, Playwright

### Short Description (~150 words)

In life-threatening Golden Hour emergencies across India—acute stroke (~2 million neurons lost per minute), cardiac arrest, airway choking, or trauma—bystanders lose critical time to panic, patchy connectivity, language barriers, and "transfer-trap" hospital guesswork. **Prana 108** is an offline-first Progressive Web App engineered for `360px` Android phones in **English, हिन्दी, and मराठी**.

Powered by four deterministic algorithms (**PCDM**, **GH-CWR**, **CMP-SFL**, **HV-Trust**), it provides an unobstructed **`108` ambulance call**, guided `neuro`/`cardiac`/`airway`/`trauma` checklists, live synthesized **`110 BPM` CPR**, Choking, and Tourniquet coaches, and a **`307`-city / `332`-hospital India finder** cached in `IndexedDB`. When online, a `<= 2.5s`-bounded Supabase + Gemini `gemini-3.5-flash-lite` symptom assistant and OTP-protected `/er-desk` pre-alert workflow accelerate emergency hospital readiness—without ever gating `108` behind logins or network access.

### Full Description (~500 words)

#### Problem

Emergency tools fail under real Indian conditions when they require internet logins before dialing help, lock behind English-only UI, give dangerous advice (like aspirin before stroke CT or Heimlich maneuvers on infants), or route patients to basic clinics lacking a CT scanner, 24x7 Cath Lab, or Thrombectomy team.

#### Solution

**Prana 108** combines an always-available offline core with authenticated cloud coordination:

1. **Zero-Login Safety Core (Invariant I3):** `tel:108` (`+ 112/1033`), all 4 emergency workflows (`PranaTriageWizard`), live CPR/Choking/Trauma coaches, offline `IndexedDB` hospitals, and the local ABDM QR Passport work immediately offline without Phone OTP, GPS, or permissions.
2. **4 Flagship Deterministic Algorithms:**
   - **PCDM** (`src/lib/pcdm.ts`): Preserves all `1,024` BE-FAST states (`781` positive, `211` unsure, `32` conservative) plus cardiac, airway, and trauma protocols and explicit `STOP — DO NOT` warnings.
   - **GH-CWR** (`src/engine/gh-cwr.ts`): Matches symptom capabilities and acute time windows to facility tiers (`thrombectomy_24x7`, `cath_lab_24x7`, `respiratory_icu`, `trauma_level_1`) with `PM-JAY` and govt-ER tie-breaks.
   - **CMP-SFL** (`src/engine/cmp-sfl.ts`): Fuses offline Hinglish/Devanagari symptom keywords with optional Gemini `gemini-3.5-flash-lite` priors under a strict monotonic safety floor.
   - **HV-Trust** (`src/engine/hv-trust.ts`): Defends against stale hospital entries and false pre-alerts via split-authority consensus and anti-swatting cooldowns.
3. **Interactive Life-Saving Coaches (`LiveCoachView`):** Pure Web Audio API `110 BPM` metronome pulse (`0` MP3 files), infant vs. adult choking branching, and arterial bleeding/tourniquet timer.
4. **Live Dispatch & Clinician Handoff:** `108` Dispatcher Call Script, 1-Tap Family WhatsApp Beacon, Flip-to-Doctor high-contrast ABDM QR Passport, and OTP-gated `/er-desk` pre-alert bay console.
5. **DPDP Act 2023 & Good Samaritan Protections:** Clear local-vs-server privacy notice, 1-tap JSON export, double-tap local wipe, `phone_hash` HMAC audit minimization, and Good Samaritan rights reference.

---

## 2-Minute Demo Video Script

| Time        | Beat                               | Visual / Action                                                                                                                                      | Narration                                                                                                                                                                    |
| ----------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0:00–0:15` | **Hook & Brand Reveal**            | Open on `360×800`: show `7.5s` ECG-to-Heart `LaunchSplash` landing on `PranaHome` (`HOLD 3s EMERGENCY`, 2x2 Bento, unobstructed `Call 108`).         | "During India's Golden Hour, bystanders need instant, trustworthy action in their own language—even offline."                                                                |
| `0:15–0:40` | **Hybrid Symptom AI + Coaches**    | Open Quick Symptom box, enter Hindi/Marathi/English symptom text, inspect Gemini `triage-assist` insight, and launch `110 BPM` CPR Coach.            | "Prana 108 combines an instant offline symptom lattice with a 2.5s-bounded Gemini model in Mumbai `ap-south-1`, launching hands-free CPR and choking coaches without login." |
| `0:40–1:05` | **4-Domain Triage & `STOP` Guard** | Walk through Neuro BE-FAST steps (`Yes` / `Not Sure`) and point out AHA windows + red `STOP — DO NOT` warnings and `108` Dispatcher Script.          | "Conservative BE-FAST logic preserves every safety invariant, flags `STOP — DO NOT` dangers, and writes a ready-to-read 108 call script."                                    |
| `1:05–1:30` | **Pan-India GH-CWR & `/er-desk`**  | Open `IndexedDB` Hospital Hub across Pune/Mumbai (`307` cities), flip ABDM QR Passport to Clinician view, and trigger Bay Acknowledge on `/er-desk`. | "GH-CWR matches hospital capabilities to the patient's clinical window across 307 Indian cities, hands off an ABDM QR Passport, and pre-alerts the receiving ER desk."       |
| `1:30–2:00` | **Verification, Security & Close** | Switch to Offline mode (Service Worker reload) and show `npm run verify` (`195` Vitest tests / `34` files + `16` Playwright e2e cases).              | "Verified offline via Workbox, 195 Vitest unit/safety checks, 16 mobile Playwright tests, strict CSP, and zero client-exposed secrets."                                      |
