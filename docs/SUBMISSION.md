# Hackathon Submission Copy & Demo Script

## Submission Fields

- **Project Title:** BE-FAST Stroke Check
- **Tagline:** Offline-first stroke triage-awareness PWA with instant 108 escalation, Pune hospital finder, and QR Stroke Passport in English, Hindi, and Marathi.
- **Built With:** React 19, TypeScript, Vite, Tailwind CSS v4, vite-plugin-pwa (Workbox), lucide-react, qrcode.react, Vitest, vitest-axe, Playwright

### Short Description (~150 words)

Every minute of an untreated acute ischemic stroke destroys roughly 2 million neurons, yet bystanders often lose critical time due to panic, poor connectivity, language barriers, or uncertainty over where to go. **BE-FAST Stroke Check** is an offline-first, zero-backend Progressive Web App designed for low-end Android phones (`360px` width) in **English, हिन्दी, and मराठी**.

It guides users through all five **BE-FAST** warning signs (`Balance`, `Eyes`, `Face`, `Arm`, `Speech`) with `>= 20px` typography, `>= 48px` touch targets, tap-triggered audio readout, and an always-visible **`108` ambulance button**. Any `Yes` or conservative `Not Sure` answer escalates immediately—never downgrading uncertain signs—to a distance-ranked **Pune Stroke Hospital Finder** (progressive coarse→refine GPS with city search fallback; cities without verified data show a no-coverage `108` state) and a scannable **QR Stroke Passport** for WhatsApp, SMS, and ER intake.

### Full Description (~500 words)

#### Problem

Stroke is a medical emergency where minutes determine recovery, yet public awareness tools frequently fail when they are needed most: they assume reliable mobile data, use small English-only text, or silently drop uncertain observations. Furthermore, traditional FAST screening misses roughly 14.1% of acute strokes involving balance or vision symptoms—a gap BE-FAST reduces to 4.4%.

#### Solution

**BE-FAST Stroke Check** is a client-side, zero-backend triage-awareness PWA built for emergency usability under stress:

1. **Unobstructed `108` Escalation:** A sticky `tel:108` header (`<= 72px`) remains visible and tappable at the top of every screen, never gated behind location or audio permissions.
2. **Accessible 5-Step BE-FAST Wizard:** Covers Balance, Eyes, Face, Arm, and Speech in English, Hindi, and Marathi (`>= 20px` text, `>= 48px` buttons, `>= 12px` spacing), with `tabIndex={-1}` heading focus management and a single `aria-live="polite"` region.
3. **Conservative Triage Engine:** A pure TypeScript engine verified across all `1,024` (`4^5`) BE-FAST combinations ensures any `Yes` or `Not Sure` sign routes to `EMERGENCY_ESCALATE`.
4. **Honest Tap-Only TTS:** Uses native `window.speechSynthesis` pre-warmed on mount, discloses when Marathi falls back to a Hindi Devanagari voice, and disables cleanly with `aria-disabled` + explanation when no voices exist.
5. **Offline Pune Hospital Finder:** Bundles 10 Pune stroke centers with progressive coarse→refine GPS (stable distance badges) and city search (bundled Pune results; cities without verified data show a no-coverage `108` state) plus universal Google Maps and `tel:` links.
6. **Staleness-Safe QR Stroke Passport:** Keeps `Last known well` per-episode (never persisted), requires explicit confirmation before reusing saved age/blood-thinner/contact details (`befast.passport.v2`), and formats sanitized QR, WhatsApp, and SMS payloads.

#### Challenges

- Fixing `position: sticky` trapping caused by `overflow-x: hidden` on the root wrapper (`BUG-001`).
- Preventing stale `Last known well` and `Recorded at` timestamps from leaking across triage episodes (`BUG-002`).
- Keeping Step 1 fit above the `640px` fold and eliminating `360px` button text overflow (`BUG-003`, `BUG-007`).
- Enforcing strict CSP (`script-src 'self'`, `style-src 'self'`) without breaking Workbox or Tailwind.

#### What's Next

- Native-speaker review of Hindi/Marathi copy (`docs/translation-review.md`) and ER phone verification (`docs/data-verification.md`).
- Physical Android TalkBack, Marathi TTS, and Samsung Internet verification.

---

## 2-Minute Demo Video Script

| Time        | Beat                         | Visual / Action                                                                                                                 | Narration                                                                                                                                                           |
| ----------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0:00–0:15` | **Hook**                     | Show `360×800` phone screen with sticky red `Call 108` bar.                                                                     | "In an acute stroke, roughly two million neurons are lost every minute. During a panic, bystanders need clarity in seconds—even without internet."                  |
| `0:15–0:40` | **5-Step Flow**              | Tap through Balance (`Yes`), Eyes (`Not Sure`), Face (`No`), Arm (`Yes`), Speech (`No`), plus `Back`.                           | "BE-FAST Stroke Check walks anyone through Balance, Eyes, Face, Arm, and Speech with 20px+ text and 48px touch targets. Even 'Not Sure' escalates conservatively."  |
| `0:40–0:55` | **Escalation & `108`**       | Scroll Escalation screen; point to sticky `Call 108` at top.                                                                    | "On the Escalation screen, the red 108 ambulance button stays pinned at the top while you check nearby Pune stroke hospitals."                                      |
| `0:55–1:15` | **Offline Demo**             | Toggle Airplane Mode, reload page, search `Pune` in the city search.                                                            | "With Airplane Mode on, the Workbox service worker serves the entire app offline, and the city search shows bundled Pune stroke hospitals immediately."             |
| `1:15–1:30` | **Hindi / Marathi**          | Tap `हि` and `म` in sticky header; tap `ऐका` (Listen).                                                                          | "One tap switches the entire UI, hospital names, and tap-to-listen voice prompts into Hindi or Marathi."                                                            |
| `1:30–1:45` | **Passport QR**              | Select `Within 30 mins`, enter age, show `QRCodeSVG` and WhatsApp/SMS buttons.                                                  | "The Stroke Passport records Last Known Well for this episode only and generates an offline QR code and WhatsApp/SMS summary for the ER."                           |
| `1:45–2:00` | **Safety, Security & Close** | Show `npm run verify` output (`126` Vitest tests / `23` files + `28` Playwright e2e cases + Lighthouse `99` perf / `100` a11y). | "Zero backend, zero tracking, strict CSP, and 126 Vitest plus 28 Playwright e2e checks. Built as a fast, accessible triage-awareness aid when every minute counts." |
