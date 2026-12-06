# BE-FAST Visual Design System

This document records the semantic design tokens, WCAG AA contrast verification, typography, spacing, elevation, and motion rules implemented in [src/index.css](../src/index.css).

## 1. Semantic Color Palette & WCAG AA Contrast Ratios

All color tokens are defined as CSS custom properties in `:root` (light default), `@media (prefers-color-scheme: dark)`, and explicit `[data-theme="dark"]` / `[data-theme="light"]` overrides. Automated verification runs in [src/utils/themeTokens.test.ts](../src/utils/themeTokens.test.ts).

### Light Mode Tokens

| Role                    | Token                                                | Hex                    | Paired Against        | Contrast Ratio | WCAG AA Target   |
| :---------------------- | :--------------------------------------------------- | :--------------------- | :-------------------- | :------------- | :--------------- |
| Primary text on canvas  | `--color-text` on `--color-bg`                       | `#0F172A` on `#F8FAFC` | Canvas background     | **17.06:1**    | >= 4.5:1 (AAA)   |
| Primary text on surface | `--color-text` on `--color-surface`                  | `#0F172A` on `#FFFFFF` | Card surface          | **17.85:1**    | >= 4.5:1 (AAA)   |
| Muted text on surface   | `--color-text-muted` on `--color-surface`            | `#334155` on `#FFFFFF` | Card surface          | **10.35:1**    | >= 4.5:1 (AAA)   |
| Emergency CTA           | `#FFFFFF` on `--color-emergency`                     | `#FFFFFF` on `#DC2626` | 108 / Yes button      | **4.83:1**     | >= 4.5:1 (AA)    |
| Unsure CTA              | `#FFFFFF` on `--color-unsure`                        | `#FFFFFF` on `#B45309` | Not Sure button       | **5.02:1**     | >= 4.5:1 (AA)    |
| Calm / No CTA           | `#FFFFFF` on `--color-calm`                          | `#FFFFFF` on `#15803D` | No / Monitor accent   | **5.02:1**     | >= 4.5:1 (AA)    |
| Emergency chip / banner | `--color-emergency-text` on `--color-emergency-soft` | `#991B1B` on `#FEF2F2` | Soft emergency tint   | **7.60:1**     | >= 4.5:1 (AAA)   |
| Unsure chip / banner    | `--color-unsure-text` on `--color-unsure-soft`       | `#92400E` on `#FFFBEB` | Soft unsure tint      | **6.84:1**     | >= 4.5:1 (AA+)   |
| Calm banner             | `--color-calm-text` on `--color-calm-soft`           | `#166534` on `#F0FDF4` | Soft calm tint        | **6.81:1**     | >= 4.5:1 (AA+)   |
| UI border on surface    | `--color-border` on `--color-surface`                | `#64748B` on `#FFFFFF` | Card / control border | **4.76:1**     | >= 3.0:1 (AA UI) |

### Dark Mode Tokens

| Role                    | Token                                                | Hex                    | Paired Against        | Contrast Ratio | WCAG AA Target   |
| :---------------------- | :--------------------------------------------------- | :--------------------- | :-------------------- | :------------- | :--------------- |
| Primary text on canvas  | `--color-text` on `--color-bg`                       | `#F8FAFC` on `#0B1120` | Canvas background     | **18.00:1**    | >= 4.5:1 (AAA)   |
| Primary text on surface | `--color-text` on `--color-surface`                  | `#F8FAFC` on `#0F172A` | Card surface          | **17.06:1**    | >= 4.5:1 (AAA)   |
| Muted text on surface   | `--color-text-muted` on `--color-surface`            | `#CBD5E1` on `#0F172A` | Card surface          | **12.02:1**    | >= 4.5:1 (AAA)   |
| Emergency CTA           | `#FFFFFF` on `--color-emergency`                     | `#FFFFFF` on `#DC2626` | 108 / Yes button      | **4.83:1**     | >= 4.5:1 (AA)    |
| Unsure CTA              | `#FFFFFF` on `--color-unsure`                        | `#FFFFFF` on `#B45309` | Not Sure button       | **5.02:1**     | >= 4.5:1 (AA)    |
| Calm / No CTA           | `#FFFFFF` on `--color-calm`                          | `#FFFFFF` on `#15803D` | No / Monitor accent   | **5.02:1**     | >= 4.5:1 (AA)    |
| Emergency chip / banner | `--color-emergency-text` on `--color-emergency-soft` | `#FCA5A5` on `#450A0A` | Soft emergency tint   | **8.51:1**     | >= 4.5:1 (AAA)   |
| Unsure chip / banner    | `--color-unsure-text` on `--color-unsure-soft`       | `#FCD34D` on `#451A03` | Soft unsure tint      | **10.39:1**    | >= 4.5:1 (AAA)   |
| Calm banner             | `--color-calm-text` on `--color-calm-soft`           | `#86EFAC` on `#052E16` | Soft calm tint        | **10.62:1**    | >= 4.5:1 (AAA)   |
| UI border on surface    | `--color-border` on `--color-surface`                | `#94A3B8` on `#0F172A` | Card / control border | **6.96:1**     | >= 3.0:1 (AA UI) |

## 2. Typography & Self-Hosted Font

- **Latin Variable Font:** `Inter` (`public/fonts/inter-var-latin.woff2`, `48,256` bytes / `47.1 KB`), sourced from `@fontsource-variable/inter` (SIL Open Font License 1.1). Precached by Workbox (`dist/sw.js`) for 100% offline availability with zero external network requests.
- **Devanagari Fallback Stack:** `"Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", system-ui, sans-serif` — uses built-in OS Devanagari fonts rather than bundling a separate Devanagari webfont (`121 KB`) so total precached font weight stays well under `150 KB`.
- **Minimum Type Scale:**
  - Body, inputs, labels, hints, language buttons: `>= 20px` (`text-[20px]`)
  - Primary CTAs (`tel:108`, `Yes`/`Not Sure`/`No`, Hospital Actions): `>= 22px` bold (`text-[22px] font-bold`)
  - Screen `<h1>` headings: `24px` bold (`text-[24px] font-bold`)

## 3. Spacing, Radii, Elevation & Ergonomics

- **Touch Targets & Gaps:** Every interactive button, link, select, and input maintains `>= 48px × 48px` (`min-h-[48px] min-w-[48px]`) with `>= 12px` (`gap-3`) between adjacent targets.
- **Corner Radii:** `--radius-card: 20px` (`rounded-[20px]` / `rounded-2xl`) for cards and tactile answer rows; `--radius-pill: 9999px` for primary `tel:108` and chip pills.
- **Elevation (2 levels max):**
  - `--shadow-card`: `0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)`
  - `--shadow-elevated`: `0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)`
- **Sticky Emergency Header:** Kept `<= 72px` height (`safe-sticky-header`) with a single `tel:108` red pill (`animate-pulse-once`) and segmented `EN | हि | म` control.

## 4. Theme Switching & Reduced Motion

- **Theme Control:** Follows system `prefers-color-scheme` by default and persists manual Light/Dark selection under `localStorage` key `befast_theme` (`data-theme` attribute on `<html>`), toggled from the bottom of `<main>` so the sticky header stays compact at `320px`.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables `.animate-pulse-once`, `.animate-step-enter`, and CSS transitions/scroll-behavior globally.
