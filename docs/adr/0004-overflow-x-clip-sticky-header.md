# ADR 0004: Use `overflow-x: clip` Instead of `overflow-x: hidden`

- **Status:** Accepted (`BUG-001`)

## Context

Setting `overflow-x: hidden` on the root wrapper in `src/App.tsx` caused CSS to coerce `overflow-y` to `auto`, trapping the sticky `tel:108` header inside an inner box so it scrolled off-screen on the Escalation screen.

## Decision

Use `overflow-x-clip` (`overflow-x: clip`) and `min-h-dvh` on the root shell so horizontal overflow is clipped cleanly without creating a scroll container around `position: sticky` elements.

## Consequences

- **Positive:** The `<= 72px` red `Call 108` header remains sticky at `top >= 0` across Wizard, Escalation, Monitor, and focused inputs.
- **Trade-off:** Relies on modern mobile browsers supporting `overflow-x: clip` (supported across Chromium 90+, Safari 16+, Firefox 81+).
