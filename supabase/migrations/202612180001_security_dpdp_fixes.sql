-- Prana 108 — Security, RLS Performance, Atomic Rate Limiting & DPDP 30-Day Purge Remediation

-- 1. Lock down SECURITY DEFINER functions from public/anon/authenticated REST RPC access
-- and set explicit immutable search_path on purge_expired_prana_records.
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

REVOKE ALL ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
  ) THEN
    REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;

-- 2. Enable pg_cron & ensure DPDP 30-day automatic daily purge job is active
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'prana108_dpdp_30d_purge'
  ) THEN
    PERFORM cron.schedule(
      'prana108_dpdp_30d_purge',
      '15 3 * * *',
      'SELECT public.purge_expired_prana_records();'
    );
  END IF;
END;
$$;

-- 3. Fix Auth RLS InitPlan performance warning on public.pre_alerts
DROP POLICY IF EXISTS pre_alerts_er_admin_select ON public.pre_alerts;
CREATE POLICY pre_alerts_er_admin_select
  ON public.pre_alerts
  FOR SELECT
  TO authenticated
  USING (
    COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'role'), '') = 'er_admin'
    OR COALESCE(((SELECT auth.jwt()) -> 'app_metadata' ->> 'phone_hash'), '') = phone_hash
  );

-- 4. Cover er_institutes.hospital_id foreign key & link seeded institutes to real hospitals
CREATE INDEX IF NOT EXISTS idx_er_institutes_hospital_id
  ON public.er_institutes (hospital_id);

UPDATE public.er_institutes
SET hospital_id = 'ruby-hall-sassoon'
WHERE institute_id = 'RUBY-PUN-01'
  AND hospital_id IS NULL
  AND EXISTS (SELECT 1 FROM public.hospitals WHERE id = 'ruby-hall-sassoon');

UPDATE public.er_institutes
SET hospital_id = 'kem-mumbai'
WHERE institute_id = 'KEM-MUM-01'
  AND hospital_id IS NULL
  AND EXISTS (SELECT 1 FROM public.hospitals WHERE id = 'kem-mumbai');

-- 5. Atomic server-side rate-limit token bucket function (prevents TOCTOU races)
CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_bucket_key TEXT,
  p_max_tokens INTEGER DEFAULT 10,
  p_window_seconds INTEGER DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_row public.rate_limits%ROWTYPE;
  v_elapsed DOUBLE PRECISION;
  v_replenished INTEGER;
  v_tokens INTEGER;
BEGIN
  IF p_max_tokens <= 0 OR p_window_seconds <= 0 THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.rate_limits (bucket_key, tokens, last_refill_at, blocked_until)
  VALUES (p_bucket_key, p_max_tokens, v_now, NULL)
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT * INTO v_row
  FROM public.rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF v_row.blocked_until IS NOT NULL AND v_row.blocked_until > v_now THEN
    RETURN FALSE;
  END IF;

  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_row.last_refill_at)));
  v_replenished := FLOOR((v_elapsed / p_window_seconds) * p_max_tokens)::INTEGER;
  v_tokens := LEAST(p_max_tokens, COALESCE(v_row.tokens, 0) + v_replenished);

  IF v_tokens <= 0 THEN
    UPDATE public.rate_limits
    SET tokens = 0,
        last_refill_at = CASE WHEN v_replenished > 0 THEN v_now ELSE v_row.last_refill_at END,
        blocked_until = v_now + interval '60 seconds'
    WHERE bucket_key = p_bucket_key;
    RETURN FALSE;
  END IF;

  UPDATE public.rate_limits
  SET tokens = v_tokens - 1,
      last_refill_at = CASE WHEN v_replenished > 0 THEN v_now ELSE v_row.last_refill_at END,
      blocked_until = NULL
  WHERE bucket_key = p_bucket_key;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
