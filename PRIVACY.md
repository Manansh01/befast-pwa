# Privacy Policy & DPDP Act 2023 Disclosure (Plain Language)

**Prana 108 — Golden Hour Emergency Care** runs offline-first on your device with strictly bounded, consent-scoped cloud features:

- **Zero Login Wall for Emergencies:** Calling `108` / `112` / `1033`, running all 4 triage flows (`neuro`, `cardiac`, `airway`, `trauma`), using the CPR/Choking/Trauma coaches, searching offline `IndexedDB` hospitals, and displaying your ABDM QR Passport **never** require an account, Phone OTP, analytics cookies, or ad trackers.
- **What stays on your device (`localStorage` & `IndexedDB` `prana108_db`):**
  - UI preferences (`befast_language`, `befast_theme`, `befast_haptics`, `befast_reduce_motion`, `prana_voice_coach_default`, `prana_privacy_accepted_v1`), optional Medical ID (`prana_medical_profile_v1`: name, blood group, ABHA ID, conditions, allergies, emergency contact), reload-gated Passport details (`befast.passport.v2`), and the Pan-India offline hospital replica (`prana108_db`).
  - **Last Known Well** stays in RAM for the active episode only and is never persisted.
  - Inside **Settings -> Privacy & Data Controls**, you can export your device data in 1 tap (`prana108-local-data.json`) or erase everything locally with double-tap wipe.
- **Location (GPS):** Coordinates are computed in memory to rank nearby hospitals and are only included if you explicitly tap Maps directions, Family Beacon share, or confirm an authenticated ER Pre-Alert.
- **When data is sent to Supabase (`ap-south-1`):**
  - **Symptom AI Assist (`triage-assist`):** When online, only your symptom text snippet (`<= 600` chars) and selected language are sent within a `2200ms` server / `2500ms` client timeout (no name, phone, or ABHA ID).
  - **Phone OTP, Hospital Add/Verify & ER Pre-Alert:** Strictly gated behind user-initiated Phone OTP (`+91`), using salted HMAC `phone_hash` audit records (`30`-day auto-purge) and strict PostgreSQL RLS.
- **External User-Triggered Shares:** Nothing is sent to WhatsApp, SMS, Google Maps, or phone dialers unless you tap the action button directly.
