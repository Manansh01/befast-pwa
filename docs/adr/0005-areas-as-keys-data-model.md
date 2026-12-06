# ADR 0005: Multi-Key `areas[]` Data Model for Hospital Filtering

- **Status:** Accepted (`BUG-004`)

## Context

Storing one plain `area` string per hospital caused Pune locality filtering to split `"Hadapsar"` (`sahyadri-hadapsar`) and `"Hadapsar / Magarpatta"` (`noble-hadapsar`), preventing bystanders in Hadapsar from seeing both hospitals together.

## Decision

Add a normalized `areas: Array<{ key, en, hi, mr }>` field to each hospital in `src/data/hospitals.json`, update `rankHospitals()` to match against `hospital.areas[].key` as well as legacy `hospital.area`, and populate the localized dropdown with `getLocalizedAreaOptions(language)`.

## Consequences

- **Positive:** Selecting `"Hadapsar"` ranks both Hadapsar facilities first, while `"Magarpatta"` still isolates Noble Hospitals first—preserving canonical English hospital names, coordinates, and phone numbers for `tel:` and Maps links.
- **Trade-off:** The legacy `area` subtitle string is retained for display/test compatibility.
