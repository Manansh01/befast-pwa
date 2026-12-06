# BE-FAST Stroke Triage PWA — Threat Model

## 1. Assets

1. **Patient Age** (`patientAge`): Semi-persistent clinical intake metadata (`0–120`).
2. **Emergency Contact Phone** (`emergencyContactPhone`): Family phone number used to prefill `sms:` sharing.
3. **Blood-Thinner Status** (`onBloodThinners`): Critical clinical flag (`yes` / `no` / `unknown`) affecting thrombolysis decisions.
4. **Last Known Well** (`lastKnownWell` + selection time): Per-episode symptom onset window; stale values risk wrong treatment-window decisions.
5. **GPS Position** (`lat`, `lng`): Ephemeral device location used solely in-memory for Haversine hospital sorting.

## 2. Trust Boundaries

1. **`localStorage` (`befast.passport.v2`, `befast_language`, `befast_theme`, `befast_haptics`, `befast_install_dismissed`, `befast_offline_toast_shown`)**: Readable/writable by same-origin scripts or physical device access; treated as untrusted input on read.
2. **Outbound Native URI Schemes (`tel:`, `sms:`, `https://wa.me/`, Google Maps URLs)**: Crosses out of the PWA into OS dialer, messaging, or Maps apps; inputs must be strictly sanitized and URL-encoded.
3. **QR Code Payload (`QRCodeSVG`)**: Scanned by ER staff/devices; control characters or unbounded strings could spoof extra lines.
4. **Service Worker (`dist/sw.js`, Workbox)**: Serves cached assets offline; must only cache same-origin build artifacts (`'self'`).
5. **npm Supply Chain (`package.json`, `package-lock.json`)**: Build-time and runtime dependencies; runtime dependencies are locked to 4 SRL packages (`react`, `react-dom`, `lucide-react`, `qrcode.react`).

## 3. Threats & Mitigations

| ID        | Threat                                                            | Impact                                                                                  | Mitigation / Status                                                                                                                                                                                                                       |
| --------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SEC-001` | XSS / external script injection or clickjacking                   | Arbitrary code execution or UI redressing over emergency 108 button                     | Strict CSP (`script-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`), `frame-ancestors 'none'` in HTTP headers (`public/_headers`, `docs/deployment.md`), zero `dangerouslySetInnerHTML`/`eval`/`new Function`. |
| `SEC-002` | Stale or tampered `localStorage` data                             | Wrong LKW or corrupted age/phone injected into ER summary                               | Strict schema validation on read (discard corrupt fields), LKW never persisted, confirmation banner required before reusing saved values.                                                                                                 |
| `SEC-003` | URI / newline injection in `tel:`, `sms:`, `wa.me`, or Maps links | Malicious scheme (`javascript:`), unintended phone dial, or spoofed lines in share text | Phone sanitizer (digits + optional leading `+`, 7–15 digits), `encodeURIComponent` on share text/params, control-character stripping + length caps, `rel="noopener noreferrer"` on `target="_blank"`.                                     |
| `SEC-004` | GPS / PII exfiltration or third-party tracking                    | Location or health data leaked over network                                             | Privacy by design: `connect-src 'self'`, zero analytics/fetch/telemetry; GPS coordinates stay in RAM only (never written to `localStorage` or transmitted).                                                                               |
| `SEC-005` | Physical device access to unencrypted `localStorage`              | Someone holding the phone can read saved age/blood-thinner/contact                      | **Accepted risk** (standard browser `localStorage` limitation for offline zero-backend PWA); mitigated with `Clear Saved Passport` button and explicit one-line privacy notice.                                                           |
| `SEC-006` | Vulnerable or unpinned npm dependencies                           | Build-time or runtime compromise                                                        | Locked `package-lock.json`, `npm audit --omit=dev --audit-level=high`, `.nvmrc` + `engines`, CycloneDX SBOM (`docs/sbom.json`), license inventory (`docs/licenses.md`).                                                                   |
