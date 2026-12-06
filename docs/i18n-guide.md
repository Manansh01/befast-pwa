# Internationalization (`i18n`) Guide

## 1. Architecture

All UI copy lives in a single JSON dictionary ([src/data/i18n.json](../src/data/i18n.json)) type-checked at compile time by `satisfies Record<Language, TranslationSchema>` in [src/data/i18n.ts](../src/data/i18n.ts). Any missing or mistyped key fails `npm run typecheck` immediately.

Hospital and Pune locality display names live alongside each record in [src/data/hospitals.json](../src/data/hospitals.json) and are resolved via `getLocalizedHospitalName()` and `getLocalizedAreaOptions()` in [src/data/hospitals.ts](../src/data/hospitals.ts), falling back to English when a translation field is absent.

## 2. Currently Supported Languages

- **English (`en`)**: Source language.
- **Hindi (`hi`)**: AI-assisted translation + Devanagari hospital transliterations (`name_hi`, `areas[].hi`).
- **Marathi (`mr`)**: AI-assisted translation + Devanagari hospital transliterations (`name_mr`, `areas[].mr`).

## 3. Review Status of `hi` and `mr`

- Hospital and area transliterations are listed in [docs/translation-review.md](translation-review.md) with blank `"Verified By / Date"` columns.
- **Human native-speaker review is still pending** for both UI copy (`i18n.json`) and hospital/area transliterations (`hospitals.json`) prior to public launch.

## 4. Adding a New Language

1. Add the new ISO 639-1 code to `Language` in [src/types/stroke.ts](../src/types/stroke.ts).
2. Add the matching language key and complete `TranslationSchema` object to [src/data/i18n.json](../src/data/i18n.json).
3. Update `LANGUAGES` in [src/components/EmergencyHeader.tsx](../src/components/EmergencyHeader.tsx) and fallback handling in [src/utils/tts.ts](../src/utils/tts.ts) / [src/data/hospitals.ts](../src/data/hospitals.ts).
4. Update document title & `lang` handling tests (`src/App.accessibility.test.tsx`), language matrix overflow checks (`e2e/befast.spec.ts`), and run `npm run verify`.
5. Remember to verify the 360px sticky header fits without wrapping or horizontal overflow (`scrollWidth <= innerWidth`).
