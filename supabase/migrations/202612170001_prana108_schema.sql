-- Prana 108 — Canonical Pan-India Emergency Care Schema (ap-south-1 Mumbai)
-- Enforces DPDP Act 2023 data minimization, salted HMAC audit hashing, strict RLS,
-- and 30-day automatic purge of pre-alert audit logs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Canonical Pan-India Hospitals Registry
CREATE TABLE IF NOT EXISTS public.hospitals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_hi TEXT,
  name_mr TEXT,
  area TEXT NOT NULL,
  area_hi TEXT,
  area_mr TEXT,
  city_id TEXT NOT NULL,
  district_code TEXT NOT NULL,
  state_code TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 6.0 AND 38.0),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 68.0 AND 98.0),
  emergency_phone TEXT NOT NULL,
  stroke_tier TEXT NOT NULL CHECK (stroke_tier IN ('comprehensive', 'primary')),
  facility_tier TEXT NOT NULL DEFAULT 'district_secondary' CHECK (
    facility_tier IN ('tertiary_comprehensive', 'district_secondary', 'chc_phc_basic')
  ),
  capabilities TEXT NOT NULL DEFAULT '',
  capability_tags TEXT[] NOT NULL DEFAULT ARRAY['stabilization_basic']::text[],
  pmjay_empaneled BOOLEAN NOT NULL DEFAULT FALSE,
  govt_facility BOOLEAN NOT NULL DEFAULT FALSE,
  hfr_id TEXT,
  hv_trust_score INTEGER NOT NULL DEFAULT 45 CHECK (hv_trust_score BETWEEN 0 AND 100),
  verification_state TEXT NOT NULL DEFAULT 'unverified' CHECK (
    verification_state IN ('unverified', 'community_confirmed', 'er_verified', 'flagged_stale', 'pending_review')
  ),
  data_source TEXT NOT NULL DEFAULT 'abdm_hfr' CHECK (
    data_source IN ('baseline', 'abdm_hfr', 'osm', 'er_admin', 'community')
  ),
  pre_alert_supported BOOLEAN NOT NULL DEFAULT FALSE,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hospitals_district_updated
  ON public.hospitals (district_code, updated_at);
CREATE INDEX IF NOT EXISTS idx_hospitals_city
  ON public.hospitals (city_id);

-- 2. Split-Authority Hospital Verification Reports & Moderation Queue
CREATE TABLE IF NOT EXISTS public.hospital_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id TEXT NOT NULL REFERENCES public.hospitals(id) ON DELETE CASCADE,
  actor_hash TEXT NOT NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('official_registry', 'er_admin', 'otp_community')),
  actor_trust_tier TEXT NOT NULL CHECK (actor_trust_tier IN ('unverified', 'otp_verified', 'er_admin', 'cooldown', 'suspended')),
  action_type TEXT NOT NULL CHECK (action_type IN ('confirm_open', 'report_phone_bad', 'report_closed', 'propose_pin_fix', 'edit_capabilities')),
  proposed_phone TEXT,
  proposed_lat DOUBLE PRECISION,
  proposed_lng DOUBLE PRECISION,
  proposed_capabilities TEXT[],
  reporter_lat DOUBLE PRECISION,
  reporter_lng DOUBLE PRECISION,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'approved', 'queued_moderation', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verifications_hospital_recent
  ON public.hospital_verifications (hospital_id, created_at DESC);

-- 3. Salted Caller Trust Profiles (No Raw Phone Numbers Stored)
CREATE TABLE IF NOT EXISTS public.caller_trust_profiles (
  phone_hash TEXT PRIMARY KEY,
  device_hash TEXT,
  trust_tier TEXT NOT NULL DEFAULT 'otp_verified' CHECK (trust_tier IN ('unverified', 'otp_verified', 'er_admin', 'cooldown', 'suspended')),
  false_alert_strikes INTEGER NOT NULL DEFAULT 0 CHECK (false_alert_strikes >= 0),
  cooldown_until TIMESTAMPTZ,
  last_otp_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Automated ER Pre-Alerts & Realtime Desk State
CREATE TABLE IF NOT EXISTS public.pre_alerts (
  alert_id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL,
  phone_hash TEXT NOT NULL REFERENCES public.caller_trust_profiles(phone_hash) ON DELETE CASCADE,
  target_hospital_id TEXT REFERENCES public.hospitals(id) ON DELETE SET NULL,
  target_hospital_name TEXT,
  city_id TEXT NOT NULL,
  emergency_type TEXT NOT NULL CHECK (emergency_type IN ('neuro', 'cardiac', 'airway', 'trauma')),
  acuity_tier TEXT NOT NULL CHECK (acuity_tier IN ('RESUSCITATION_IMMEDIATE', 'HYPERACUTE_SPECIALTY', 'URGENT_STABILIZATION', 'OBSERVE_CONSERVATIVE')),
  approx_lat DOUBLE PRECISION,
  approx_lng DOUBLE PRECISION,
  clinical_flags TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  er_briefing_summary TEXT NOT NULL,
  timeline_events JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'dispatched' CHECK (status IN ('sending', 'dispatched', 'retracted_by_user', 'acknowledged', 'flagged_false', 'queued_offline', 'demo_simulated')),
  anomaly_hold_verify BOOLEAN NOT NULL DEFAULT FALSE,
  anomaly_reasons TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  acknowledged_by_hash TEXT,
  acknowledged_bay TEXT,
  acknowledged_at TIMESTAMPTZ,
  is_training_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX IF NOT EXISTS idx_pre_alerts_hospital_created
  ON public.pre_alerts (target_hospital_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pre_alerts_caller_recent
  ON public.pre_alerts (phone_hash, created_at DESC);

-- 5. Zero-PII Salted Pre-Alert Audit Log (Strict 30-Day DPDP Auto-Purge)
CREATE TABLE IF NOT EXISTS public.pre_alert_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  device_hash TEXT,
  ip_hash TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('dispatched', 'anomaly_held', 'retracted', 'er_acknowledged', 'er_flagged_false', 'blocked_cooldown')),
  anomaly_reasons TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  purge_after TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX IF NOT EXISTS idx_pre_alert_audit_purge
  ON public.pre_alert_audit (purge_after);

-- 6. Opt-In Anonymous Golden Hour Timing Metrics (Zero PII)
CREATE TABLE IF NOT EXISTS public.golden_hour_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id TEXT NOT NULL,
  district_code TEXT NOT NULL,
  emergency_type TEXT NOT NULL CHECK (emergency_type IN ('neuro', 'cardiac', 'airway', 'trauma')),
  acuity_tier TEXT NOT NULL,
  lkw_elapsed_min INTEGER,
  pre_alert_used BOOLEAN NOT NULL DEFAULT FALSE,
  triage_duration_sec INTEGER CHECK (triage_duration_sec >= 0 AND triage_duration_sec <= 86400),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Server-Side Rate Limits Token Bucket
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key TEXT PRIMARY KEY,
  tokens INTEGER NOT NULL DEFAULT 10,
  last_refill_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_until TIMESTAMPTZ
);

-- ============================================================================
-- STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- Direct browser clients can NEVER mutate hospitals, trust scores, audits, or pre-alerts.
-- All writes are strictly gated through authenticated Edge Functions using service_role.
-- ============================================================================

ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospital_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caller_trust_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pre_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pre_alert_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.golden_hour_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Hospitals: Public read-only for emergency delta-sync (Invariant I3/I4: no login wall)
DROP POLICY IF EXISTS hospitals_public_read ON public.hospitals;
CREATE POLICY hospitals_public_read
  ON public.hospitals
  FOR SELECT
  USING (TRUE);

-- Pre-alerts: Read restricted strictly to authenticated ER Admins (JWT role = 'er_admin')
-- or matching caller phone_hash custom claim; all writes exclusively service_role Edge Function.
DROP POLICY IF EXISTS pre_alerts_er_admin_select ON public.pre_alerts;
CREATE POLICY pre_alerts_er_admin_select
  ON public.pre_alerts
  FOR SELECT
  TO authenticated
  USING (
    COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'er_admin'
    OR COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'phone_hash'), '') = phone_hash
  );

-- Golden Hour Metrics: Opt-in anonymous insert only; aggregate read by service_role
DROP POLICY IF EXISTS golden_hour_metrics_anon_insert ON public.golden_hour_metrics;
CREATE POLICY golden_hour_metrics_anon_insert
  ON public.golden_hour_metrics
  FOR INSERT
  WITH CHECK (lkw_elapsed_min IS NULL OR lkw_elapsed_min >= 0);

-- Note: hospital_verifications, caller_trust_profiles, pre_alert_audit, and rate_limits
-- have RLS ENABLED with ZERO anon/authenticated policies -> 100% locked down to Edge Functions (service_role).

-- ============================================================================
-- DPDP 2023 30-DAY AUTOMATIC PURGE JOB
-- ============================================================================

CREATE OR REPLACE FUNCTION public.purge_expired_prana_records()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  deleted_audit INTEGER := 0;
  deleted_alerts INTEGER := 0;
BEGIN
  DELETE FROM public.pre_alert_audit
  WHERE purge_after < now();
  GET DIAGNOSTICS deleted_audit = ROW_COUNT;

  DELETE FROM public.pre_alerts
  WHERE expires_at < now();
  GET DIAGNOSTICS deleted_alerts = ROW_COUNT;

  RETURN deleted_audit + deleted_alerts;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_prana_records() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_prana_records() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'prana108_dpdp_30d_purge',
      '15 3 * * *',
      'SELECT public.purge_expired_prana_records();'
    );
  END IF;
END;
$$;
