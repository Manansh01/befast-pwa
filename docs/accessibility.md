# Accessibility

## Implemented Ergonomics & Assistive Support

- **Typography & Contrast:** Base font `>= 20px` (`src/index.css`), primary CTAs `22px` bold, WCAG AA verified Light (`#F8FAFC`/`#FFFFFF`/`#0F172A`) and Dark (`#0B1120`/`#0F172A`/`#F8FAFC`) tokens (`src/utils/themeTokens.test.ts`), `@media (prefers-contrast: more)` thicker borders/stronger muted text, `@media (prefers-reduced-motion: reduce)` motion suppression, and `overflow-x-clip` across `320px–430px` viewports.
- **Touch Targets & Spacing:** All interactive buttons and links enforce `min-h >= 48px` and `min-w >= 48px` with `>= 12px` (`gap-3`) spacing; max 2 primary CTAs per hospital card.
- **Heading Hierarchy & Focus Management:** Exactly one `<h1>` per screen (`BefastWizard` step title, Escalation heading, Monitor heading) with `tabIndex={-1}` and `focus({ preventScroll: true })` on step transitions and outcome appearance—without stealing focus on initial load or language switch.
- **Mounted-Once Live Region:** A single `<div aria-live="polite" aria-atomic="true" className="sr-only">` stays mounted inside `<main>` and announces step transitions (`"Step 2 of 5: Eyes"`) and outcomes.
- **Document Metadata:** `document.documentElement.lang` and `document.title` update dynamically for `en`, `hi`, and `mr`.
- **Honest Tap-Only TTS:** Pre-warms voices (`voiceschanged` with 1s cap), falls back cleanly (`mr-IN` → `hi-IN` → any voice), discloses fallback language near `Listen` (`>= 20px`), and sets `aria-disabled="true"` (focusable) with a visible explanation when voices are unavailable.
- **QR Alternative Text:** `<QRCodeSVG />` carries both `title` and `aria-label`.

## Automated Testing Performed

- **`vitest-axe` (`src/App.accessibility.test.tsx`):** Zero violations on English Wizard and Escalation screens (`color-contrast` disabled in `jsdom`).
- **Playwright e2e (`e2e/befast.spec.ts`):** Verifies `>= 20px` computed font size on all visible text elements, `>= 48px` touch targets, `>= 12px` sibling spacing, `<= 2` hospital CTAs, sticky `tel:108` (`top >= 0`), and zero horizontal overflow across `en`/`hi`/`mr` at `360×800` and `360×640`.

## Needs Real-Device Checks

- **Android TalkBack:** Confirm heading focus announcement and single `aria-live` readout across Next/Back/Escalation/Monitor transitions and `aria-disabled="true"` Listen state.
- **Android Chrome & Samsung Internet TTS, Haptics & Install:** Confirm real `voiceschanged` timing and Marathi (`mr-IN` vs `hi-IN` fallback) playback, `navigator.vibrate` haptic feel, `beforeinstallprompt` sheet, and dark/QR readability in outdoor sunlight.
