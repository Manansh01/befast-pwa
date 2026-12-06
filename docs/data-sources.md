# Hospital Data Provenance & Verification

## 1. Dataset Overview

- **Source file:** [src/data/hospitals.json](../src/data/hospitals.json)
- **Typed wrapper:** [src/data/hospitals.ts](../src/data/hospitals.ts)
- **Hospital count:** `10` stroke hospitals across Pune (`5` `comprehensive`, `5` `primary`), bundled statically at build time for 100% offline Haversine ranking with zero external API calls.

## 2. Schema & Multi-Area Representation

Each hospital entry includes:

- Immutable routing & contact fields: `id`, `name`, `area` (legacy subtitle kept for backward compatibility), `lat`, `lng`, `emergencyPhone` (`+91...`), `strokeTier` (`"comprehensive"` | `"primary"`), and `verified` (`boolean`).
- Localized display fields (`BUG-006`): optional `name_hi`, `name_mr` (rendered in the UI with automatic fallback to English `name`).
- Multi-key area array (`BUG-004`): `areas: Array<{ key, en, hi, mr }>` allowing facilities serving overlapping localities (such as `noble-hadapsar` matching both `hadapsar` and `magarpatta`) to rank together without affecting canonical English URLs.

## 3. Automated Validation (`prebuild`)

Every production build runs [scripts/validate-hospitals.mjs](../scripts/validate-hospitals.mjs) (`npm run validate:hospitals`):

- Verifies unique `id` values and valid Pune bounding box (`lat` in `18.3–18.75`, `lng` in `73.6–74.1`).
- Verifies `+91` phone formatting and non-empty localized area keys.
- Emits a non-fatal warning when two records share an `emergencyPhone` (currently fires for `sahyadri-hadapsar` and `sahyadri-deccan` on `+912067215000`, tracked as `BUG-012`).
- [src/data/hospitals.test.ts](../src/data/hospitals.test.ts) asserts that IDs, coordinates, phone numbers, `strokeTier`, and `verified` flags match baseline `git HEAD` records and that Maps/`tel:` URIs never use localized strings.

## 4. Verification Status

- Only `3` of `10` records carry `"verified": true` in `hospitals.json` (`ruby-hall-sassoon`, `ruby-hall-wanowrie`, `ruby-hall-hinjawadi`).
- **Nothing in [docs/data-verification.md](data-verification.md) is signed off by a human yet.** All 10 emergency desk numbers, GPS coordinates, and stroke-capability tiers require phone-call and pin verification prior to public deployment.
