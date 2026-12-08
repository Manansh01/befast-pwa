# Judges Verification Guide

## Judging Criteria → Concrete Evidence

| Criterion                | Concrete Evidence in Repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Impact**               | Addresses time-critical stroke awareness (`~1.9–2.0M` neurons/min, [docs/clinical-basis.md](clinical-basis.md)) and BE-FAST sensitivity (`14.1%` → `4.4%` missed, Aroor et al. 2017) in `en`, `hi`, and `mr` with unobstructed sticky `108` ambulance dialing.                                                                                                                                                                                                                                                                                                    |
| **Innovation**           | Zero-backend offline PWA: progressive coarse→refine GPS with a bounded refine window (no hard 4s fail), city search with an explicit no-coverage `108` state for cities without verified data, live `Last known well` elapsed timer chip, honest TTS fallback disclosure (`mr` → `hi`), tap/escalation haptics, and reload confirmation gate (`befast.passport.v2`) for QR/clipboard/WhatsApp/SMS ER handoff.                                                                                                                                                     |
| **Technical quality**    | Exhaustive `4^5 = 1,024`-combination pure TypeScript safety matrix ([src/engine/decisionEngine.test.ts](../src/engine/decisionEngine.test.ts)), strict CSP (`script-src 'self'`, `style-src 'self'`), sanitizer + storage schema tests ([src/utils/security.test.ts](../src/utils/security.test.ts)), design-token WCAG contrast test ([src/utils/themeTokens.test.ts](../src/utils/themeTokens.test.ts)), prebuild dataset validator ([scripts/validate-hospitals.mjs](../scripts/validate-hospitals.mjs)), and `0` prod vulnerabilities (`npm run audit:prod`). |
| **UX and accessibility** | Headless Lighthouse **Performance `99`**, **Accessibility `100`**, **Best Practices `100`**, **SEO `82`** ([docs/reports/lighthouse.report.html](reports/lighthouse.report.html)); `vitest-axe` **0 violations** ([src/App.accessibility.test.tsx](../src/App.accessibility.test.tsx)); semantic Light/Dark tokens (`>= 4.83:1` text contrast), `prefers-contrast: more`, `prefers-reduced-motion: reduce`, `>= 20px` text, `>= 48px` targets, `>= 12px` spacing, sticky `tel:108`, and `0` overflow across `360×800` and `360×640`.                              |
| **Feasibility**          | Zero server hosting cost (`connect-src 'self'`), Workbox offline precaching (`11` entries, `413.13 KiB`), GitHub Actions CI & tag Release workflows ([ci.yml](../.github/workflows/ci.yml), [release.yml](../.github/workflows/release.yml)), Dependabot, CycloneDX SBOM ([docs/sbom.json](sbom.json)), and MIT license ([LICENSE](../LICENSE)).                                                                                                                                                                                                                  |
| **Presentation**         | Scannable [README.md](../README.md) with Mermaid diagrams & `360×800` screenshots ([docs/screenshots/](screenshots/)), [docs/SUBMISSION.md](SUBMISSION.md), Architecture Decision Records ([docs/adr/](adr/0001-pwa-offline-first.md)), full traceability ([docs/traceability.md](traceability.md)), and transparent verification logs ([docs/bug-log.md](bug-log.md), [docs/data-verification.md](data-verification.md)).                                                                                                                                        |

## 60-Second Verification

```bash
git clone https://github.com/Manansh01/befast-pwa.git
cd befast-pwa
npm ci
npm run verify
```

**Expected output:**

- `npm run typecheck` (`tsc --noEmit`): exit `0`
- `npm run test:coverage` (`vitest run --coverage`): **22 test files, 122/122 tests passed** (`97.02%` statements, `87.23%` branches, `100%` functions, `97.02%` lines; thresholds `95/87/95/95`)
- `npm run build`: `prebuild` validator passes (`10` hospitals, logs non-fatal `BUG-012` duplicate-phone warning), Vite + Workbox generates `dist/sw.js` (`11` precached entries, `413.13 KiB`; entry JS `92.71 kB` gzipped + lazy `StrokePassportCard` `10.69 kB` gzipped, CSS `5.62 kB` gzipped)
- `npm run test:e2e` (`playwright test`): **20/20 headless Chromium cases passed** (`10` specs × `2` viewports: `chromium-360x800` and `chromium-360x640`), `0` console errors/warnings, `0` external network requests
- `npm run check:docs` (`node scripts/check-docs.mjs`): documentation links, layer counts, Lighthouse parity, and placeholders verified
