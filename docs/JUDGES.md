# Judges Verification Guide

## Judging Criteria → Concrete Evidence

| Criterion                | Concrete Evidence in Repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Impact**               | Covers full Golden Hour emergencies (**Neuro / Stroke**, **Cardiac / Arrest**, **Airway / Choking**, **Trauma / Bleeding / Snakebite**) across **`307` Indian cities (`332` hospitals, `36` States/UTs)** in `en`, `hi`, and `mr` with unobstructed `108` / `112` / `1033` ambulance dialing.                                                                                                                                                                                                                                    |
| **Innovation**           | Four deterministic offline engines (**PCDM**, **GH-CWR**, **CMP-SFL**, **HV-Trust**) paired with `prana108_db` `IndexedDB` delta sync, live synthesized Web Audio `110 BPM` CPR metronome, 1-tap Family Beacon, Flip-to-Doctor ABDM QR Passport, `/er-desk` live bay console, and `<= 2.5s`-bounded Supabase + Gemini **`gemini-3.5-flash-lite`** symptom assist.                                                                                                                                                                |
| **Technical quality**    | Exhaustive `4^5 = 1,024`-state safety matrix ([decisionEngine.test.ts](../src/engine/decisionEngine.test.ts), [pcdm.test.ts](../src/lib/__tests__/pcdm.test.ts)), strict CSP (`index.html`, `public/_headers`, [vercel.json](../vercel.json)), Supabase RLS + HMAC anti-swatting (`202612170001_prana108_schema.sql`), sanitizer & static security scans ([security.test.ts](../src/utils/security.test.ts)), and `0` prod vulnerabilities (`npm run audit:prod`).                                                               |
| **UX and accessibility** | `vitest-axe` **0 violations** ([App.accessibility.test.tsx](../src/App.accessibility.test.tsx)); semantic Daylight Clinical & Matte Graphite tokens ([themeTokens.test.ts](../src/utils/themeTokens.test.ts)), `prefers-reduced-motion`, `>= 18px` instructions, `>= 48px` targets, unobstructed `tel:108`, and `0` overflow across `360×800` & `360×640`. Baseline v0.8.0 Lighthouse capture: **Performance `99`**, **Accessibility `100`**, **Best Practices `100`**, **SEO `82`** ([report](reports/lighthouse.report.html)). |
| **Feasibility**          | Deterministic offline-first PWA (`41` Workbox precache entries, `1284.74 KiB`) with optional free/low-cost Supabase `ap-south-1` + Vercel deployment ([vercel.json](../vercel.json)), GitHub Actions CI & Release workflows ([ci.yml](../.github/workflows/ci.yml), [release.yml](../.github/workflows/release.yml)), CycloneDX SBOM ([sbom.json](sbom.json)), and MIT license ([LICENSE](../LICENSE)).                                                                                                                          |
| **Presentation**         | [README.md](../README.md) with Mermaid diagrams, [SUBMISSION.md](SUBMISSION.md), Architecture Decision Records ([docs/adr/](adr/0001-pwa-offline-first.md)), full traceability ([traceability.md](traceability.md)), verification logs ([bug-log.md](bug-log.md), [data-verification.md](data-verification.md)), and `v1.0.0` release notes ([v1.0.0.md](releases/v1.0.0.md)).                                                                                                                                                   |

## 60-Second Verification

```bash
git clone https://github.com/Manansh01/befast-pwa.git
cd befast-pwa
npm ci
npm run verify
```

**Expected output (`v1.0.0`):**

- `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.test.json --noEmit`): exit `0`
- `npm run test:coverage` (`vitest run --coverage`): **`34` test files, `192/192` tests passed** (`vitest.config.ts` thresholds `82/75/78/82`)
- `npm run build`: `prebuild` validator passes, Vite + Workbox generates `dist/sw.js` (`41` precache entries, `1284.74 KiB`)
- `npm run test:e2e` (`playwright test`): **`14/14` headless Chromium cases passed** (`7` specs × `2` viewports: `chromium-360x800` and `chromium-360x640`)
- `npm run check:docs` (`node scripts/check-docs.mjs`): documentation links, layer counts, baseline Lighthouse parity, and placeholders verified
