# Prana 108 Visual Design System

This document records the **Daylight Clinical** & **Matte Graphite** semantic design tokens, WCAG AA/AAA contrast verification, self-hosted typography, spacing, and motion rules implemented in [src/index.css](../src/index.css).

## 1. Semantic Color Palette & WCAG AA/AAA Contrast Ratios

All color tokens are defined as CSS custom properties in `:root` (Daylight Clinical default), `@media (prefers-color-scheme: dark)`, and explicit `[data-theme="dark"]` / `[data-theme="light"]` overrides. Automated verification runs in [src/utils/themeTokens.test.ts](../src/utils/themeTokens.test.ts).

### Daylight Clinical (Light Mode Tokens)

| Role                    | Token                                | Hex                    | Paired Against                   | Contrast / Target                |
| :---------------------- | :----------------------------------- | :--------------------- | :------------------------------- | :------------------------------- |
| Primary text on canvas  | `--text-primary` on `--bg-canvas`    | `#0F172A` on `#F7F8FA` | Canvas background                | `>= 4.5:1` (AAA)                 |
| Primary text on surface | `--text-primary` on `--bg-surface`   | `#0F172A` on `#FFFFFF` | Card surface                     | `>= 4.5:1` (AAA)                 |
| Muted text on surface   | `--text-secondary` on `--bg-surface` | `#475569` on `#FFFFFF` | Card surface                     | `>= 4.5:1` (AA+)                 |
| Brand / Prana Crimson   | `--accent-crimson`                   | `#E02438`              | `HOLD 3s EMERGENCY` / active 108 | High-visibility emergency accent |
| Emergency CTA           | `#FFFFFF` on `--color-emergency`     | `#FFFFFF` on `#DC2626` | 108 / Yes button                 | `>= 4.5:1` (AA)                  |
| Unsure CTA              | `#FFFFFF` on `--color-unsure`        | `#FFFFFF` on `#B45309` | Not Sure button                  | `>= 4.5:1` (AA)                  |
| Calm / No CTA           | `#FFFFFF` on `--color-calm`          | `#FFFFFF` on `#15803D` | No / Monitor accent              | `>= 4.5:1` (AA)                  |
| Teal Clinical Tint      | `--tint-teal-fg` on `--tint-teal-bg` | `#0F766E` on `#E6F4F1` | Clinical info / verified pills   | `>= 4.5:1` (AA+)                 |

### Matte Graphite (Dark Mode Tokens)

| Role                    | Token                                | Hex                                  | Paired Against                   | Contrast / Target                |
| :---------------------- | :----------------------------------- | :----------------------------------- | :------------------------------- | :------------------------------- |
| Primary text on canvas  | `--text-primary` on `--bg-canvas`    | `#F8FAFC` on `#0B111A`               | Canvas background                | `>= 4.5:1` (AAA)                 |
| Primary text on surface | `--text-primary` on `--bg-surface`   | `#F8FAFC` on `#151C28`               | Card surface                     | `>= 4.5:1` (AAA)                 |
| Muted text on surface   | `--text-secondary` on `--bg-surface` | `#94A3B8` on `#151C28`               | Card surface                     | `>= 4.5:1` (AA+)                 |
| Brand / Prana Crimson   | `--accent-crimson`                   | `#E02438`                            | `HOLD 3s EMERGENCY` / active 108 | High-visibility emergency accent |
| Teal Clinical Tint      | `--tint-teal-fg` on `--tint-teal-bg` | `#2DD4BF` on `rgba(15,118,110,0.22)` | Clinical info / verified pills   | `>= 4.5:1` (AA+)                 |

## 2. Typography & Self-Hosted Fonts

All fonts are self-hosted in `public/fonts/*.woff2` and precached offline by Workbox (`dist/sw.js`) with zero external font CDN calls:

- **`Plus Jakarta Sans`** (`plus-jakarta-sans-var-latin.woff2`): Primary UI display & body font
- **`JetBrains Mono`** (`jetbrains-mono-var-latin.woff2`): Monospace for timestamps, LKW counters, coordinates, and ABDM IDs
- **`Inter`** (`inter-var-latin.woff2`): Fallback UI sans-serif
- **`Noto Sans Devanagari`** (`noto-sans-devanagari-{regular,bold}.woff2`): Self-hosted Hindi (`hi`) and Marathi (`mr`) rendering
- **Type Scale:**
  - Body instructions, triage questions, inputs, and primary CTAs: `>= 18px–22px`
  - Dense `360px` Bento sublabels and `BottomDock` captions: `>= 13px–15px` without clipping or horizontal overflow

## 3. Spacing, Chrome & Ergonomics

- **Touch Targets & Gaps:** Every interactive button, Bento card, and link maintains `>= 48px × 48px` (`min-h-[48px] min-w-[48px]`) with `>= 12px` (`gap-3`) spacing.
- **Corner Radii:** `--radius-card: 22px` for cards and tactile rows; `--radius-pill: 16px` for action pills.
- **Top Chrome & Floating Bottom Dock:** `TopChrome.tsx` (`EN | हि | म` switcher + Settings + Medical ID / OTP status) paired with a persistent floating `BottomDock.tsx` keeping `tel:108`, QR Passport, and ERs unobstructed across all screens (`.safe-main-bottom`).

## 4. Theme Switching & Reduced Motion

- **Theme Control:** Follows system `prefers-color-scheme` by default and persists manual Daylight Clinical / Matte Graphite selection under `localStorage` key `befast_theme` (`data-theme` attribute on `<html>`), toggled from `SettingsSheet.tsx`.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` and `data-reduce-motion` bypass the `7.5s` `LaunchSplash` choreography (instant fade) and disable CSS transitions/scroll-behavior globally.
