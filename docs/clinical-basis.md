# Clinical Basis & Scope

> **Disclaimer:** BE-FAST Stroke Check is a **triage-awareness aid**, not a medical diagnosis or medical device. See [MEDICAL_DISCLAIMER.md](../MEDICAL_DISCLAIMER.md).

## Why BE-FAST and Why Time Matters

- **Time-critical neuron loss:** In acute ischemic stroke, an estimated ~1.9–2.0 million neurons are lost per minute without treatment (Saver, _Stroke_ 2006; [PubMed PMID 16339467](https://pubmed.ncbi.nlm.nih.gov/16339467/)).
- **Expanding FAST to BE-FAST:** Adding **Balance** (gait/ataxia) and **Eyes** (acute vision loss/diplopia) to traditional **FAST** (**Face**, **Arm**, **Speech**, **Time**) reduced missed acute ischemic strokes from **14.1% to 4.4%** in a 736-patient cohort (Aroor, Singh, & Goldstein, _Stroke_ 2017; [PubMed PMID 28082668](https://pubmed.ncbi.nlm.nih.gov/28082668/)).

## How Signs Map to Escalation

1. All 5 BE-FAST domains (`balance`, `eyes`, `face`, `arm`, `speech`) are collected sequentially (`yes` / `no` / `unsure`), while `tel:108` remains unobstructed on every screen.
2. **Any `yes` across the 5 steps** → `EMERGENCY_ESCALATE` (`POSITIVE_SIGN_DETECTED`, 781 / 1,024 matrix states).
3. **Zero `yes` and `>= 1` `unsure`** → `EMERGENCY_ESCALATE` (`UNSURE_SIGN_CONSERVATIVE_ESCALATION`, 211 / 1,024 matrix states). Conservative routing prevents downgrading uncertain bystander observations.
4. **Zero `yes` and zero `unsure`** → `LOW_SUSPICION_MONITOR` (`NO_SIGNS_REPORTED`, 32 / 1,024 matrix states), keeping `tel:108` visible with a warning to call `108` immediately if any symptom appears.

## What the App Deliberately Does NOT Do

- Does **not** diagnose stroke, distinguish ischemic vs hemorrhagic stroke, or recommend thrombolysis/thrombectomy eligibility.
- Does **not** use AI/LLM inference, camera facial-droop detection, or voice-recognition diagnosis.
- Does **not** reuse `Last known well` across episodes (`Last known well` starts unset every triage).

## Required Clinical & Human Review Items

1. Native-speaker review of Hindi (`hi`) and Marathi (`mr`) symptom wording and hospital transliterations (`docs/translation-review.md`).
2. Phone-call verification of all 10 Pune hospital ER numbers and GPS coordinates (`docs/data-verification.md`), including `BUG-012` (`+912067215000` shared by `sahyadri-hadapsar` and `sahyadri-deccan`).
3. Clinical sign-off on plain-language bystander phrasing before any public deployment.
