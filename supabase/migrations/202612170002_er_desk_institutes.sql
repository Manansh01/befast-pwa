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

REVOKE ALL ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_er_institute_login(TEXT, TEXT) TO service_role;

-- Seed initial hospital & command ER Desk institute logins
INSERT INTO public.er_institutes (institute_id, hospital_id, institute_name, city_id, passcode_hash)
VALUES
  (
    'RUBY-PUN-01',
    NULL,
    'Ruby Hall Clinic, Sassoon Road',
    'pune',
    crypt('prana-ruby-108', gen_salt('bf'))
  ),
  (
    'KEM-MUM-01',
    NULL,
    'KEM Hospital, Parel',
    'mumbai',
    crypt('prana-kem-108', gen_salt('bf'))
  ),
  (
    'PRANA-ER-DEMO',
    NULL,
    'Prana 108 Command ER Desk',
    'all',
    crypt('prana-er-108', gen_salt('bf'))
  )
ON CONFLICT (institute_id) DO NOTHING;
