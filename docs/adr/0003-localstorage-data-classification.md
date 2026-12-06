# ADR 0003: `localStorage` Classification & Per-Episode State Split

- **Status:** Accepted (`BUG-002`, `SEC-002`)

## Context

Legacy storage persisted `lastKnownWell` and `createdAtIso` alongside static patient details (`befast_stroke_passport_v1`), creating clinical staleness risk when starting a new triage hours or days later.

## Decision

Classify all state into two tiers:

1. **Per-episode memory only (never persisted):** `responses`, `currentStepIndex`, `outcome`, `lastKnownWell`, `lastKnownWellSelectedAt`, and GPS coordinates (reset via `triageEpisodeId`).
2. **Semi-persistent `localStorage` (`befast.passport.v2`):** `onBloodThinners`, `patientAge`, `emergencyContactPhone`, and `savedAtIso`, gated behind a reload confirmation banner (`Yes, use` / `Clear`) and schema validation on read. UI preferences (`befast_language`, `befast_theme`, `befast_haptics`) are stored separately.

## Consequences

- **Positive:** Prevents stale symptom-onset timestamps from leaking into new emergencies while allowing caregivers to optionally reuse stable patient details after confirmation.
- **Trade-off:** Same-device `localStorage` remains unencrypted on an unlocked phone (documented as an accepted risk in `docs/threat-model.md`, mitigated with `Clear Saved Passport`).
