# Testing Strategy

## Automated Test Layers (Reported Separately)

| Layer | Runner | Files | Scope & Count |
|---|---|---|---|
| Type checking | `tsc --noEmit` | `tsconfig.json` | Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`) + `i18n.ts` `satisfies` check |
| Dataset validation | `node scripts/validate-hospitals.mjs` | `src/data/hospitals.json` | Unique IDs, Pune bounding box (`18.3–18.75`, `73.6–74.1`), `+91` phone format, non-fatal `BUG-012` duplicate-phone warning |
| Decision engine (Node) | Vitest | `src/engine/decisionEngine.test.ts` | All `1,024` BE-FAST combinations (`4^5`: 781 positive, 211 unsure, 32 low-suspicion) + Haversine & URI builders (`9` tests) |
| Pure utilities & data (Node) | Vitest | `src/utils/passport.test.ts`, `src/data/hospitals.test.ts`, `src/utils/security.test.ts`, `src/utils/themeTokens.test.ts` | Payload `now` timestamp, `v1`→`v2` migration, throwing `Storage`, hospital ID/coord/phone immutability, multi-area ranking, sanitizers, CSP & static dangerous-API scan, WCAG AA token contrast & `inter-var-latin.woff2` size (`20` tests across `4` files) |
| Haptics, TTS & Components (`jsdom`) | Vitest + RTL + `vitest-axe` | `src/utils/haptics.test.ts`, `src/utils/tts.test.ts`, `src/components/HospitalFinder.test.tsx`, `src/components/StrokePassportCard.test.tsx`, `src/components/UxTouches.test.tsx`, `src/App.accessibility.test.tsx` | Haptics detection/reduced-motion/`try/catch`, `speechSynthesis` (`voiceschanged`, `mr`→`hi` fallback, sync `speak`), area sort (`hi`/`mr`), Passport confirmation banner & `Start Over`, LKW minute timer & cleanup, clipboard fallback, install banner dismissal, focus/live region/`axe` (`20` tests across `6` files) |
| **Vitest Subtotal** | `npm test` | **`11` files** | **`49` passing tests** |
| **End-to-End (Headless Chromium)** | Playwright (`npm run test:e2e`) | `e2e/befast.spec.ts` | **`9` specs × `2` viewports (`360×800`, `360×640`) = `18` passing cases**: 5-step flow, Monitor, sticky `tel:108`, `en`/`hi`/`mr` overflow/keys, WCAG invariants (`>= 20px` text, `>= 48px` targets, `>= 12px` gaps, `<= 2` CTAs, LKW timer, Copy summary), Passport reload, SW offline reload, 4s GPS fallback, Hadapsar/Magarpatta ranking, 0 console/network errors |
| Documentation parity | `node scripts/check-docs.mjs` | `scripts/check-docs.mjs` | Verifies required docs/ADRs, local links, separate Vitest (`49`/`11`) & Playwright (`18`/`9×2`) counts, Lighthouse score parity, and placeholder format |
| Production supply chain | `npm run audit:prod` | `package-lock.json` | `npm audit --omit=dev --audit-level=high` (`0` vulnerabilities) |

## Running All Checks
```bash
npm run verify
```
`npm run verify` executes sequentially: `npm run typecheck && npm test && npm run build && npm run test:e2e && npm run check:docs`.
