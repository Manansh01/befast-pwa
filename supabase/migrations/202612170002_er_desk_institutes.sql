-- Prana 108 — ER Desk Institute Registry & Authentication (ap-south-1)
-- Provides institute Login ID + bcrypt passcode verification for /er-desk.

CREATE TABLE IF NOT EXISTS public.er_institutes (
  institute_id TEXT PRIMARY KEY,
  hospital_id TEXT REFERENCES public.hospitals(id) ON DELETE SET NULL,
  institute_name TEXT NOT NULL,
  city_id TEXT NOT NULL,
  passcode_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.er_institutes ENABLE ROW LEVEL SECURITY;

-- Zero anon/authenticated policies: strictly verified via service_role Edge Function.

CREATE OR REPLACE FUNCTION public.verify_er_institute_login(
  p_institute_id TEXT,
  p_passcode TEXT
)
RETURNS TABLE (
  institute_id TEXT,
  hospital_id TEXT,
  institute_name TEXT,
  city_id TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    i.institute_id,
    i.hospital_id,
    i.institute_name,
    i.city_id
  FROM public.er_institutes AS i
  WHERE UPPER(i.institute_id) = UPPER(TRIM(p_institute_id))
    AND i.active = TRUE
    AND i.passcode_hash = crypt(p_passcode, i.passcode_hash)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) TO service_role;

-- Demo ER Desk institute seed removed; provision real hospital accounts and bcrypt hashes out-of-band.
