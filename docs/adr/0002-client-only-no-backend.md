# ADR 0002: Client-Only, Zero-Backend Architecture

- **Status:** Accepted

## Context

Running a backend server introduces latency, single points of failure, authentication complexity, hosting costs, and protected health information (PHI) compliance risk.

## Decision

Run all triage evaluation (`src/engine/triageEngine.ts`), Haversine distance ranking (`src/engine/hospitalRanker.ts`), QR code rendering (`qrcode.react`), and native escalation links (`tel:108`, `wa.me`, `sms:`, Google Maps) deterministically in client-side TypeScript.

## Consequences

- **Positive:** Zero server hosting cost, zero network latency on triage decisions, zero central PHI storage, and deterministic testability across all `1,024` BE-FAST states.
- **Trade-off:** Real-time hospital bed availability and live traffic routing are deferred to OS Maps / emergency phone desks.
