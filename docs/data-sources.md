# Hospital Data Provenance & Verification

## 1. Dataset Overview

Prana 108 maintains two coordinated static seed datasets bundled cleanly for deterministic offline `IndexedDB` (`prana108_db`) and **GH-CWR** routing, augmented online by `hospitals-sync` delta updates from Supabase PostgreSQL:

- **Pan-India Seed Catalog:** [src/data/indiaHospitals.json](../src/data/indiaHospitals.json) (`src/data/indiaHospitals.ts`) — **`332` emergency hospitals mapped across `307` Indian cities (`287` districts across all `36` States and Union Territories)** generated deterministically by [scripts/ingest-india-hospitals.mjs](../scripts/ingest-india-hospitals.mjs).
- **City / District Catalog:** [src/data/locations.json](../src/data/locations.json) (`src/data/locations.ts`) — `36` States/UTs, `287` districts, and `307` searchable cities in `en`, `hi`, and `mr`.
- **Legacy Pune Baseline:** [src/data/hospitals.json](../src/data/hospitals.json) (`src/data/hospitals.ts`) — `10` Pune stroke hospitals (`5` `comprehensive`, `5` `primary`) kept intact for `rankHospitals` backward parity and regression checks.

## 2. Schema, Capabilities & Trust States

Each Pan-India `EmergencyHospital` record includes:

- Facility identifiers & coordinates: `id`, `name`, `cityId`, `stateCode`, `districtCode`, `lat`, `lng`, `emergencyPhone` (`+91...` or verified ER desk number).
- Clinical routing metadata (`GH-CWR`): `facilityTier` (`tertiary_comprehensive` | `district_secondary` | `chc_phc_basic`), `capabilityTags` (`stroke_center`, `thrombectomy_24x7`, `cath_lab_24x7`, `respiratory_icu`, `trauma_level_1`, `stabilization_basic`), `pmjayEmpaneled`, `govtFacility`, `preAlertSupported`.
- Trust state (`HV-Trust`): `verificationState` (`er_verified` | `community_confirmed` | `pending_review` | `unverified` | `flagged_stale`) and `hvTrustScore`.

## 3. Automated Validation (`prebuild`)

Every production build runs [scripts/validate-hospitals.mjs](../scripts/validate-hospitals.mjs) (`npm run validate:hospitals`):

- Verifies unique `id` values and valid Pune bounding box (`lat` in `18.3–18.75`, `lng` in `73.6–74.1`) for `hospitals.json`.
- Verifies `+91` phone formatting and non-empty localized area keys, emitting a non-fatal warning when two records share `emergencyPhone` (`BUG-012`: `sahyadri-hadapsar` and `sahyadri-deccan`).
- [src/data/hospitals.test.ts](../src/data/hospitals.test.ts) and [src/data/locations.test.ts](../src/data/locations.test.ts) verify immutability, safe URI formatting, and Pan-India lookup coverage.

## 4. Verification Status

- Only `3` of `10` baseline Pune records carry `"verified": true` in `hospitals.json` (`ruby-hall-sassoon`, `ruby-hall-wanowrie`, `ruby-hall-hinjawadi`).
- **Real-world phone & ER capability audit remains ongoing:** Community and ER-admin verification submissions can now be queued/submitted in-app (`HospitalHubModals.tsx` + `hospital-verify`), while static baseline entries in [docs/data-verification.md](data-verification.md) still await signed human phone/coordinate sign-off before claiming full Pan-India clinical directory certification.
