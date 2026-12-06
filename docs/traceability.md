# Requirements, Safety Invariants & Bug Traceability Matrix

Every row below maps a safety invariant, bug fix, or security control to verified code, automated tests, and git commit history.

## 1. Clinical Safety Invariants (`I1`–`I4`)

| ID | Requirement | Code Location | Automated Verification | Commit |
| :--- | :--- | :--- | :--- | :--- |
| `I1` | Collect all 5 BE-FAST domains before routing; any `yes` routes to `EMERGENCY_ESCALATE` (`POSITIVE_SIGN_DETECTED`) | [src/engine/triageEngine.ts](../src/engine/triageEngine.ts), [src/components/BefastWizard.tsx](../src/components/BefastWizard.tsx) | [decisionEngine.test.ts](../src/engine/decisionEngine.test.ts) (`781 / 1,024` states), [befast.spec.ts](../e2e/befast.spec.ts) (`#1`) | `6b03de2`, `b1b653a` |
| `I2` | Any `unsure` sign (with zero `yes`) routes conservatively to `EMERGENCY_ESCALATE` (`UNSURE_SIGN_CONSERVATIVE_ESCALATION`) | [src/engine/triageEngine.ts](../src/engine/triageEngine.ts) | [decisionEngine.test.ts](../src/engine/decisionEngine.test.ts) (`211 / 1,024` states) | `6b03de2`, `b1b653a` |
| `I3` | `tel:108` remains unobstructed and visible on every screen, never gated behind modals or permissions | [src/components/EmergencyHeader.tsx](../src/components/EmergencyHeader.tsx), [src/App.tsx](../src/App.tsx) | [befast.spec.ts](../e2e/befast.spec.ts) (`#3`, `#5`, `#8`) | `dc48350`, `0d8104f` |
| `I4` | Pure deterministic offline evaluation & silent fallback on geolocation/TTS/storage failure | [src/engine/triageEngine.ts](../src/engine/triageEngine.ts), [src/hooks/useStrokeLocation.ts](../src/hooks/useStrokeLocation.ts), [src/utils/tts.ts](../src/utils/tts.ts) | [decisionEngine.test.ts](../src/engine/decisionEngine.test.ts), [tts.test.ts](../src/utils/tts.test.ts), [befast.spec.ts](../e2e/befast.spec.ts) (`#7`, `#8`) | `6b03de2`, `785c247`, `8518bf6` |

## 2. Bug Fixes (`BUG-001`–`BUG-012` & `A11Y-001`)

| ID | Issue Summary | Code Location | Automated Verification | Commit / Status |
| :--- | :--- | :--- | :--- | :--- |
| `BUG-001` | Sticky `tel:108` header trapped by `overflow-x: hidden` | `src/App.tsx`, `src/components/EmergencyHeader.tsx`, `src/index.css`, `index.html` | [befast.spec.ts](../e2e/befast.spec.ts) (`#3`) | `0d8104f` (Fixed) |
| `BUG-002` | Stale LKW / passport values persisted across triages | `src/utils/passport.ts`, `src/components/StrokePassportCard.tsx`, `src/App.tsx` | [passport.test.ts](../src/utils/passport.test.ts), [StrokePassportCard.test.tsx](../src/components/StrokePassportCard.test.tsx), [befast.spec.ts](../e2e/befast.spec.ts) (`#6`) | `8d60455` (Fixed) |
| `BUG-003` | `"Unknown"` blood-thinner button overflowed at 360px | `src/components/StrokePassportCard.tsx`, `src/data/i18n.json` | [befast.spec.ts](../e2e/befast.spec.ts) (`#4`, `#5`) | `8d60455` (Fixed) |
| `BUG-004` | Hadapsar split across `"Hadapsar"` and `"Hadapsar / Magarpatta"` | `src/data/hospitals.json`, `src/data/hospitals.ts`, `src/engine/hospitalRanker.ts`, `src/components/HospitalFinder.tsx` | [hospitals.test.ts](../src/data/hospitals.test.ts), [HospitalFinder.test.tsx](../src/components/HospitalFinder.test.tsx), [befast.spec.ts](../e2e/befast.spec.ts) (`#9`) | `ff07ca2` (Fixed) |
| `BUG-005` | Area `<select>` default label truncated at 360px | `src/components/HospitalFinder.tsx`, `src/data/i18n.json` | [befast.spec.ts](../e2e/befast.spec.ts) (`#4`) | `0d8104f` (Fixed) |
| `BUG-006` | Hospital/area display names untranslated | `src/data/hospitals.json`, `src/data/hospitals.ts`, `src/components/HospitalFinder.tsx`, `docs/translation-review.md` | [hospitals.test.ts](../src/data/hospitals.test.ts) | `4a23a1f` (Fixed; human review open) |
| `BUG-007` | Step 1 `"No"` CTA sat below 800px/640px fold | `src/components/BefastWizard.tsx`, `src/components/EmergencyHeader.tsx` | [befast.spec.ts](../e2e/befast.spec.ts) (`#4`, `#5`) | `0d8104f` (Fixed) |
| `BUG-008` | Focus management & single `aria-live="polite"` step announcements | `src/components/BefastWizard.tsx`, `src/App.tsx` | [App.accessibility.test.tsx](../src/App.accessibility.test.tsx) | `4a23a1f` (Fixed) |
| `BUG-009` | Marathi→Hindi TTS fallback disclosure & `aria-disabled` empty-voice note | `src/utils/tts.ts`, `src/components/BefastWizard.tsx` | [tts.test.ts](../src/utils/tts.test.ts), [App.accessibility.test.tsx](../src/App.accessibility.test.tsx) | `4a23a1f` (Fixed) |
| `BUG-010` | Dynamic `html[lang]`, `document.title`, and QR `title`/`aria-label` | `src/App.tsx`, `src/components/StrokePassportCard.tsx` | [App.accessibility.test.tsx](../src/App.accessibility.test.tsx) (`vitest-axe`) | `4a23a1f` (Fixed) |
| `BUG-011` | Synchronous `speechSynthesis.speak()` from pre-warmed cache | `src/utils/tts.ts`, `src/components/BefastWizard.tsx` | [tts.test.ts](../src/utils/tts.test.ts) | `ff07ca2` (Fixed) |
| `BUG-012` | Shared emergency phone (`+912067215000`) on `sahyadri-hadapsar` & `sahyadri-deccan` | `src/data/hospitals.json`, `scripts/validate-hospitals.mjs`, `docs/data-verification.md` | [hospitals.test.ts](../src/data/hospitals.test.ts) | `b27ee58` (Open — needs human verification) |
| `A11Y-001` | Compact header `label-content-name-mismatch` advisory in Lighthouse | `src/components/EmergencyHeader.tsx` | `docs/reports/lighthouse.report.json` | Open (Low priority) |

## 3. Security Controls (`SEC-001`–`SEC-006`)

| ID | Control | Code Location | Automated Verification | Commit |
| :--- | :--- | :--- | :--- | :--- |
| `SEC-001` | Strict CSP & HTTP security headers (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`) | `index.html`, `public/_headers`, `docs/deployment.md` | [security.test.ts](../src/utils/security.test.ts), [befast.spec.ts](../e2e/befast.spec.ts) | `dd2155a` |
| `SEC-002` | Strict `localStorage` schema validation & range checks on read | `src/utils/passport.ts` | [security.test.ts](../src/utils/security.test.ts), [passport.test.ts](../src/utils/passport.test.ts) | `dd2155a` |
| `SEC-003` | Control-char stripping, length caps, & URI sanitization (`tel:`, `sms:`, `wa.me`, Maps) | `src/utils/passport.ts` | [security.test.ts](../src/utils/security.test.ts) | `dd2155a` |
| `SEC-004` | Localized privacy disclosure near share buttons & threat model | `src/components/StrokePassportCard.tsx`, `src/data/i18n.json`, `docs/threat-model.md` | [App.accessibility.test.tsx](../src/App.accessibility.test.tsx) | `dd2155a` |
| `SEC-005` | Node `.nvmrc`, `engines`, `audit:prod`, license inventory, & CycloneDX SBOM | `.nvmrc`, `package.json`, `docs/licenses.md`, `docs/sbom.json` | `npm run audit:prod` | `dd2155a` |
| `SEC-006` | Static scan blocking `dangerouslySetInnerHTML`, `eval`, `new Function` in `src/` | [src/utils/security.test.ts](../src/utils/security.test.ts) | [security.test.ts](../src/utils/security.test.ts) | `dd2155a` |
