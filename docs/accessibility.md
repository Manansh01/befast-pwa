# Accessibility

## Implemented Ergonomics & Assistive Support

- **Typography & Contrast:** Body instructions, triage questions, inputs, and primary CTAs enforce `>= 18px` (`>= 13px–15px` for dense `360px` Bento sublabels and bottom dock captions without clipping). WCAG AA/AAA contrast is verified across **Daylight Clinical** (`#F7F8FA` / `#FFFFFF` / `#0F172A` / `#E02438`) and **Matte Graphite** (`#0B111A` / `#151C28` / `#F8FAFC` / `#E02438`) in [themeTokens.test.ts](../src/utils/themeTokens.test.ts), alongside `@media (prefers-contrast: more)`, `@media (prefers-reduced-motion: reduce)`, and zero horizontal overflow across `360px–430px` viewports.
- **Touch Targets & Spacing:** All interactive buttons, Bento cards, and links enforce `min-h >= 48px` and `min-w >= 48px` with `>= 12px` (`gap-3`) spacing and unobstructed `tel:108` access in `TopChrome` and `BottomDock`.
- **Heading Hierarchy & Focus Management:** One `<h1>` per screen (`PranaHome`, `PranaTriageWizard`, `LiveCoachView`, `EmergencyEscalationView`, `ErDeskView`) with `tabIndex={-1}` and `focus({ preventScroll: true })` on step transitions and outcome appearance—without stealing focus on initial load or language switch.
- **Mounted-Once Live Region:** A single `<div aria-live="polite" aria-atomic="true" className="sr-only">` stays mounted inside `<main>` and announces step transitions and outcomes.
- **Document Metadata:** `document.documentElement.lang` and `document.title` update dynamically for `en`, `hi`, and `mr`.
- **Honest Tap-Only TTS:** Pre-warms `window.speechSynthesis` voices (`voiceschanged` with 1s cap), falls back cleanly (`mr-IN` → `hi-IN` → any voice), discloses fallback language near `Listen`, and falls back to silent text / `aria-disabled="true"` when voices are unavailable.
- **QR Alternative Text:** Flip-to-Doctor `<QRCodeSVG />` carries both `title` and `aria-label`.

## Automated Testing Performed

- **`vitest-axe` (`src/App.accessibility.test.tsx`):** Zero violations on English Wizard and Escalation screens (`color-contrast` disabled in `jsdom`).
- **Playwright e2e (`e2e/befast.spec.ts`):** `14` cases (`7` specs × `2` viewports: `360×800` and `360×640`) verifying touch targets (`>= 48px`), unobstructed `tel:108`, Flip-to-Doctor ABDM QR Passport, 307-city Hospital Hub, Live Coach + `/er-desk`, offline fallback, and zero horizontal overflow.

## Needs Real-Device Checks

- **Android TalkBack:** Confirm heading focus announcement and single `aria-live` readout across Next/Back/Escalation/Monitor/Coach transitions and `aria-disabled="true"` Listen state.
- **Android Chrome & Samsung Internet TTS, Haptics & Install:** Confirm real `voiceschanged` timing and Marathi (`mr-IN` vs `hi-IN` fallback) playback, `navigator.vibrate` haptic feel, Web Audio `110 BPM` metronome audibility, `beforeinstallprompt` sheet, and dark/QR readability in outdoor sunlight.
