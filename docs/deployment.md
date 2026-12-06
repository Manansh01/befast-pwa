# Deployment & Security Headers Guide

## Build Requirements

- Node.js `>= 20.0.0` (`.nvmrc` pinned to `26.13.1`).
- Build command:
  ```bash
  npm ci
  npm run build
  ```
  `prebuild` automatically runs `node scripts/validate-hospitals.mjs` before `vite build`, producing static assets and the Workbox service worker (`dist/sw.js`).

## HTTPS Requirement

- **HTTPS is mandatory in production:** Service Workers (`dist/sw.js`), `navigator.geolocation`, and `navigator.wakeLock` require a secure context (`https://`, or `http://localhost` for local testing).

## Netlify / Cloudflare Pages (`public/_headers`)

`dist/` includes `public/_headers` automatically:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
```

## Vercel (`vercel.json`)

If deploying to **Vercel**, place the following `vercel.json` in the repository root:

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';"
        },
        {
          "key": "Referrer-Policy",
          "value": "no-referrer"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "Permissions-Policy",
          "value": "geolocation=(self), camera=(), microphone=(), payment=(), usb=()"
        }
      ]
    }
  ]
}
```

## Rollback Procedure

Because the app is a static client-side bundle with Workbox `autoUpdate`:

1. Re-deploy or promote the previous known-good static `dist/` build artifact (for example, from GitHub Releases or hosting deploy history).
2. `dist/sw.js` checks for updates when users reconnect and replaces cached assets via `cleanupOutdatedCaches: true`.
3. Never rename or break `befast.passport.v2` `localStorage` compatibility during a rollback so saved user preferences degrade safely.
