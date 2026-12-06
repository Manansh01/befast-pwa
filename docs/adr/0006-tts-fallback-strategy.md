# ADR 0006: Tap-Only TTS Pre-Warm & Honest Fallback Strategy

- **Status:** Accepted (`BUG-009`, `BUG-011`)

## Context

Auto-playing audio violates mobile autoplay and stress ergonomics, awaiting `voiceschanged` inside a tap handler risks losing user-gesture activation, and many Android devices ship `hi-IN` voices without `mr-IN`.

## Decision

1. Trigger `window.speechSynthesis` strictly on explicit user tap.
2. Pre-warm and cache voices on mount and language switch (`voiceschanged` listener with `1s` timeout cap) so `speakPrompt()` invokes `speechSynthesis.speak()` synchronously inside the click handler.
3. Fall back `mr-IN` → `hi-IN` → any voice with a visible localized note (`ttsFallbackNote`), and render `Listen` as focusable `aria-disabled="true"` with `ttsUnavailableNote` when zero voices exist.

## Consequences

- **Positive:** Preserves mobile gesture activation, never blocks visual UI or `108` access, and honestly discloses language substitutions.
- **Trade-off:** Speech availability still depends on OS TTS engine voices installed on the user's phone.
