# Clinical Basis & Scope

> **Disclaimer:** **Prana 108 — Golden Hour Emergency Care** is a **triage-awareness aid**, not a medical diagnosis or regulated medical device. See [MEDICAL_DISCLAIMER.md](../MEDICAL_DISCLAIMER.md).

## Why BE-FAST and Why Time Matters

- **Time-critical neuron loss:** In acute ischemic stroke, an estimated ~1.9–2.0 million neurons are lost per minute without treatment (Saver, _Stroke_ 2006; [PubMed PMID 16339467](https://pubmed.ncbi.nlm.nih.gov/16339467/)).
- **Expanding FAST to BE-FAST:** Adding **Balance** (gait/ataxia) and **Eyes** (acute vision loss/diplopia) to traditional **FAST** (**Face**, **Arm**, **Speech**, **Time**) reduced missed acute ischemic strokes from **14.1% to 4.4%** in a 736-patient cohort (Aroor, Singh, & Goldstein, _Stroke_ 2017; [PubMed PMID 28082668](https://pubmed.ncbi.nlm.nih.gov/28082668/)).

## How Signs Map to Escalation

1. All 5 BE-FAST domains (`balance`, `eyes`, `face`, `arm`, `speech`) are collected sequentially (`yes` / `no` / `unsure`), while `tel:108` remains unobstructed on every screen.
2. **Any `yes` across the 5 steps** → `EMERGENCY_ESCALATE` (`POSITIVE_SIGN_DETECTED`, 781 / 1,024 matrix states).
3. **Zero `yes` and `>= 1` `unsure`** → `EMERGENCY_ESCALATE` (`UNSURE_SIGN_CONSERVATIVE_ESCALATION`, 211 / 1,024 matrix states). Conservative routing prevents downgrading uncertain bystander observations.
4. **Zero `yes` and zero `unsure`** → `LOW_SUSPICION_MONITOR` (`NO_SIGNS_REPORTED`, 32 / 1,024 matrix states), keeping `tel:108` visible with a warning to call `108` immediately if any symptom appears.

## Four Golden Hour Domains (`PCDM`)

`src/lib/pcdm.ts` (**PCDM**) extends the BE-FAST stroke matrix across four emergency categories while preserving all `1,024` BE-FAST combinations:

1. **Neuro / Stroke (`neuro`):** `balance`, `eyes`, `face`, `arm`, `speech` (`781` positive / `211` unsure / `32` low-suspicion), LVO cues, and AHA/ASA acute treatment windows.
2. **Cardiac / Arrest (`cardiac`):** Unresponsive/pulseless arrest override straight to `110 BPM` CPR coach (`LiveCoachView.tsx`), chest pain, diaphoresis, and radiation red flags.
3. **Airway / Choking (`airway`):** Silent vs. partial airway obstruction with age-branched infant (`< 1` year) vs. adult choking coach (explicitly blocking Heimlich on infants).
4. **Trauma / Bleeding / Burns / Snakebite (`trauma`):** Massive arterial bleed / tourniquet timer coach, spinal immobilization, and `STOP — DO NOT` myth guards (no tourniquets/incisions for snakebite, no toothpaste/ice on burns, no oral aspirin/water/sugar for drowsy or stroke patients).

## What the App Deliberately Does NOT Do

- Does **not** diagnose stroke, MI, airway obstruction, or trauma severity, nor recommend thrombolysis/thrombectomy eligibility.
- Does **not** allow online AI (`triage-assist` Gemini `gemini-3.5-flash-lite` under `2200ms` server / `2500ms` client cap) to suppress a deterministic red flag (`enforceMonotonicSafetyFloor` in `src/engine/cmp-sfl.ts`), and never uses camera facial-droop or voice-recognition diagnosis.
- Does **not** reuse `Last known well` across episodes (`Last known well` starts unset in RAM every triage).

## Required Clinical & Human Review Items

1. Native-speaker review of Hindi (`hi`) and Marathi (`mr`) symptom wording and hospital transliterations (`docs/translation-review.md`).
2. Phone-call verification of the 10-hospital Pune baseline (`docs/data-verification.md`, including `BUG-012` shared number `+912067215000` on `sahyadri-hadapsar` and `sahyadri-deccan`) and ongoing `HV-Trust` verification across the `332`-hospital / `307`-city Pan-India registry (`src/data/indiaHospitals.json`).
3. Clinical sign-off on plain-language bystander phrasing before any public deployment.
