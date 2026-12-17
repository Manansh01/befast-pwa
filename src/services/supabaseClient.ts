import { TIMINGS_MS } from '../constants/app';

const metaEnv = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env;

const SUPABASE_URL: string =
  metaEnv?.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
const SUPABASE_ANON_KEY: string = metaEnv?.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

let inMemoryAccessToken: string | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseUrl(): string {
  return SUPABASE_URL;
}

export function setSupabaseAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getSupabaseAccessToken(): string | null {
  return inMemoryAccessToken;
}

function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine;
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = TIMINGS_MS.networkTimeoutMs,
): Promise<Response | null> {
  if (!isOnline() || typeof window === 'undefined') {
    return null;
  }

  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch {
    return null;
  } finally {
    window.clearTimeout(id);
  }
}

export async function invokeSupabaseFunction<T>(
  fnName: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    turnstileToken?: string | undefined;
    timeoutMs?: number;
    headers?: Record<string, string>;
  } = {},
): Promise<{ data: T | null; status: number; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return { data: null, status: 0, error: 'SUPABASE_NOT_CONFIGURED' };
  }

  const qs = options.query
    ? `?${new URLSearchParams(options.query).toString()}`
    : '';
  const url = `${SUPABASE_URL}/functions/v1/${encodeURIComponent(fnName)}${qs}`;

  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  } else {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  if (options.turnstileToken) {
    headers['x-turnstile-token'] = options.turnstileToken;
  }
  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  const method = options.method ?? 'POST';
  const res = await fetchWithTimeout(
    url,
    {
      method,
      headers,
      ...(options.body && method !== 'GET'
        ? { body: JSON.stringify(options.body) }
        : {}),
    },
    options.timeoutMs ?? TIMINGS_MS.networkTimeoutMs,
  );

  if (!res) {
    return { data: null, status: 0, error: 'OFFLINE_OR_TIMEOUT' };
  }

  try {
    const parsed = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      return {
        data: null,
        status: res.status,
        error: parsed.error ?? `HTTP_${res.status}`,
      };
    }
    return { data: parsed, status: res.status, error: null };
  } catch {
    return { data: null, status: res.status, error: 'MALFORMED_RESPONSE' };
  }
}

/** Sends a Supabase Auth SMS OTP to an Indian mobile number (+91XXXXXXXXXX). */
export async function requestSupabasePhoneOtp(
  e164Phone: string,
): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const res = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ phone: e164Phone }),
  });
  if (!res) {
    return { ok: false, error: 'OFFLINE_OR_TIMEOUT' };
  }
  if (!res.ok) {
    return { ok: false, error: `OTP_SEND_HTTP_${res.status}` };
  }
  return { ok: true, error: null };
}

/** Verifies SMS OTP and caches the session JWT in memory for Edge Function auth. */
export async function verifySupabasePhoneOtp(
  e164Phone: string,
  token: string,
): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const res = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ phone: e164Phone, token, type: 'sms' }),
  });
  if (!res) {
    return { ok: false, error: 'OFFLINE_OR_TIMEOUT' };
  }
  if (!res.ok) {
    return { ok: false, error: `OTP_VERIFY_HTTP_${res.status}` };
  }
  try {
    const json = (await res.json()) as { access_token?: string };
    if (json.access_token) {
      inMemoryAccessToken = json.access_token;
      return { ok: true, error: null };
    }
    return { ok: false, error: 'MISSING_SESSION_TOKEN' };
  } catch {
    return { ok: false, error: 'MALFORMED_AUTH_RESPONSE' };
  }
}

export interface SupabasePreAlertRow {
  alert_id: string;
  reference_code: string;
  target_hospital_id: string | null;
  target_hospital_name: string | null;
  city_id: string;
  emergency_type: 'neuro' | 'cardiac' | 'airway' | 'trauma';
  acuity_tier: string;
  clinical_flags: string[];
  er_briefing_summary: string;
  status: string;
  anomaly_hold_verify: boolean;
  anomaly_reasons: string[];
  acknowledged_bay: string | null;
  created_at: string;
}

/** Queries live incoming ER pre-alerts (restricted by Supabase RLS to ER Admins or caller). */
export async function fetchSupabasePreAlerts(): Promise<
  SupabasePreAlertRow[] | null
> {
  if (!isSupabaseConfigured() || !inMemoryAccessToken) return null;
  const res = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/pre_alerts?order=created_at.desc&limit=25`,
    {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${inMemoryAccessToken}`,
      },
    },
  );
  if (!res || !res.ok) return null;
  try {
    const rows = (await res.json()) as SupabasePreAlertRow[];
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

/** Inserts zero-PII opt-in Golden Hour metrics when connectivity permits. */
export async function submitGoldenHourMetric(metric: {
  city_id: string;
  district_code: string;
  emergency_type: string;
  acuity_tier: string;
  lkw_elapsed_min: number | null;
  pre_alert_used: boolean;
  triage_duration_sec: number;
}): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const res = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/golden_hour_metrics`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(metric),
    },
  );
  return Boolean(res?.ok);
}
