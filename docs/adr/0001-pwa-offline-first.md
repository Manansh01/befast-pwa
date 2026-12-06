# ADR 0001: PWA Offline-First Precache Strategy

- **Status:** Accepted

## Context

During an acute stroke in India, bystanders frequently encounter poor mobile connectivity or dead zones while trying to access warning signs and nearby hospital information.

## Decision

Use `vite-plugin-pwa` with Workbox `generateSW` (`registerType: 'autoUpdate'`) to precache the full build (`index.html`, JS/CSS bundles, `manifest.webmanifest`, `icon.svg`, and self-hosted `public/fonts/inter-var-latin.woff2`) and bind a `NavigationRoute` to `index.html`. External Google Fonts and CDNs are prohibited.

## Consequences

- **Positive:** The complete wizard, hospital ranker, and QR Stroke Passport load in Airplane Mode after the first visit with zero external requests (`connect-src 'self'`).
- **Trade-off:** Hospital records and translations require rebuilding and deploying a new app version when updated.
