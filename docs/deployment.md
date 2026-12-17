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

## Environment Variables (Vercel / Static Host)

Configure only these public client variables in **Vercel -> Project Settings -> Environment Variables** (`Production` + `Preview`):

- `VITE_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`).
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public anon/publishable key.

> Never add `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `AUDIT_HMAC_SECRET` to Vercel client environment variables; those secrets stay strictly in Supabase Edge Function secrets. If `VITE_*` variables are omitted, Prana 108 still runs in offline deterministic mode (`IndexedDB` + `CMP-SFL` + `PCDM`).

## Netlify / Cloudflare Pages (`public/_headers`)

`dist/` includes `public/_headers` automatically:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
```

## Vercel (`vercel.json`)

The repository root includes [`vercel.json`](../vercel.json), configured for Vite SPA routing (`/er-desk` rewrite to `/index.html`), Supabase-enabled CSP headers, long-lived hashed asset caching, and `no-cache` Service Worker headers so returning users upgrade cleanly from older deployments:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/((?!.*\\.[a-zA-Z0-9]+$).*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';"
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
    },
    {
      "source": "/(index.html|manifest.json|sw.js|registerSW.js|workbox-.*\\.js)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "no-cache, no-store, must-revalidate"
        }
      ]
    },
    {
      "source": "/(assets|fonts)/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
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
