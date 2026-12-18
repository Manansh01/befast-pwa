import {
  createClient,
  type SupabaseClient,
} from 'https://esm.sh/@supabase/supabase-js@2';

export const MAX_BODY_BYTES = 16 * 1024; // 16 KB DoS body cap

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-turnstile-token, x-device-id, x-er-token',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
};

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) {
    throw new Error('Missing server Supabase credentials');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Strict 16 KB bounded JSON reader rejecting oversized DoS payloads. */
export async function readBoundedJson(
  req: Request,
  maxBytes = MAX_BODY_BYTES,
): Promise<Record<string, unknown> | null> {
  const lenHeader = req.headers.get('content-length');
  if (lenHeader && Number(lenHeader) > maxBytes) {
    return null;
  }
  const buf = await req.arrayBuffer();
  if (buf.byteLength > maxBytes || buf.byteLength === 0) {
    return null;
  }
  try {
    const text = new TextDecoder().decode(buf);
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function hmacSha256Hex(
  secret: string,
  value: string,
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function getAuditHmacSecret(): Promise<string> {
  const explicit = (Deno.env.get('AUDIT_HMAC_SECRET') ?? '').trim();
  if (explicit) return explicit;
  const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  if (!serviceKey) {
    throw new Error('Missing server HMAC secret configuration');
  }
  return hmacSha256Hex(serviceKey, 'prana108-audit-hmac-v1');
}

export async function getErDeskSigningSecret(): Promise<string> {
  const explicit = (
    Deno.env.get('ER_DESK_TOKEN_SECRET') ??
    Deno.env.get('AUDIT_HMAC_SECRET') ??
    ''
  ).trim();
  if (explicit) return explicit;
  const serviceKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  if (!serviceKey) {
    throw new Error('Missing server ER Desk signing secret configuration');
  }
  return hmacSha256Hex(serviceKey, 'prana108-er-desk-signing-v1');
}

export function extractClientIp(req: Request): string {
  const realIp = (req.headers.get('x-real-ip') ?? '').trim();
  if (realIp) return realIp.slice(0, 64);
  const forwarded = (req.headers.get('x-forwarded-for') ?? '').trim();
  if (!forwarded) return 'unknown';
  const parts = forwarded
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return (parts[0] ?? 'unknown').slice(0, 64);
}

export async function verifyTurnstileToken(
  token: string | null,
  remoteIp: string | null,
): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') ?? '';
  if (!secret) {
    // Allow local/staging verification when Turnstile secret is not configured.
    return true;
  }
  if (!token) {
    return false;
  }
  try {
    const form = new URLSearchParams({ secret, response: token });
    if (remoteIp && remoteIp !== 'unknown') form.set('remoteip', remoteIp);
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: form,
      },
    );
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export interface AuthenticatedOtpActor {
  userId: string;
  phone: string;
  phoneHash: string;
  deviceHash: string;
  isErAdmin: boolean;
}

export async function requireOtpActor(
  req: Request,
  adminClient: SupabaseClient,
): Promise<AuthenticatedOtpActor | null> {
  const authHeader = req.headers.get('authorization') ?? '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return null;

  const { data, error } = await adminClient.auth.getUser(jwt);
  if (error || !data?.user) return null;

  const phone = data.user.phone ?? '';
  if (!phone) return null;

  const hmacSecret = await getAuditHmacSecret();
  const deviceId = req.headers.get('x-device-id') ?? data.user.id;
  const phoneHash = await hmacSha256Hex(hmacSecret, phone);
  const deviceHash = await hmacSha256Hex(hmacSecret, deviceId);
  const isErAdmin = data.user.app_metadata?.role === 'er_admin';

  return {
    userId: data.user.id,
    phone,
    phoneHash,
    deviceHash,
    isErAdmin,
  };
}

/** Atomic PostgreSQL token-bucket rate limit via FOR UPDATE row locking. */
export async function consumeRateLimit(
  adminClient: SupabaseClient,
  bucketKey: string,
  maxTokens = 10,
  windowSeconds = 60,
): Promise<boolean> {
  const { data, error } = await adminClient.rpc('consume_rate_limit', {
    p_bucket_key: bucketKey,
    p_max_tokens: maxTokens,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    return false;
  }
  return data === true;
}
