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

1. Add the new ISO 639-1 code to `Language` in [src/types/stroke.ts](../src/types/stroke.ts) and `SupportedLanguage` in [src/types/emergency.ts](../src/types/emergency.ts).
2. Add the matching language key and complete schema entries to [src/data/i18n.json](../src/data/i18n.json), [src/data/pranaCopy.ts](../src/data/pranaCopy.ts), [src/data/m4Copy.ts](../src/data/m4Copy.ts), and [src/data/triageContent.ts](../src/data/triageContent.ts) (`Bhashini`-ready typed dictionaries).
3. Update language switcher buttons in [src/components/shell/SettingsSheet.tsx](../src/components/shell/SettingsSheet.tsx) / [src/components/shell/TopChrome.tsx](../src/components/shell/TopChrome.tsx) and fallback handling in [src/utils/tts.ts](../src/utils/tts.ts) / [src/data/hospitals.ts](../src/data/hospitals.ts).
4. Update document title & `lang` handling tests (`src/App.accessibility.test.tsx`), language matrix overflow checks (`e2e/befast.spec.ts`), and run `npm run verify`.
5. Remember to verify the 360px top chrome and bottom dock fit without wrapping or horizontal overflow (`scrollWidth <= innerWidth`).
