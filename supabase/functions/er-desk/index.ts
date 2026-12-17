import {
  CORS_HEADERS,
  createServiceClient,
  hmacSha256Hex,
  jsonResponse,
  readBoundedJson,
} from '../_shared/security.ts';

interface ErTokenPayload {
  instituteId: string;
  hospitalId: string | null;
  instituteName: string;
  cityId: string;
  exp: number;
}

function getSigningSecret(): string {
  return (
    Deno.env.get('ER_DESK_TOKEN_SECRET') ??
    Deno.env.get('AUDIT_HMAC_SECRET') ??
    'prana108-default-er-desk-secret'
  );
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function signErToken(payload: ErTokenPayload): Promise<string> {
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(getSigningSecret(), encoded);
  return `${encoded}.${sig}`;
}

async function verifyErToken(
  token: string | null,
): Promise<ErTokenPayload | null> {
  if (!token) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = await hmacSha256Hex(getSigningSecret(), encoded);
  if (sig !== expectedSig) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as ErTokenPayload;
    if (
      !parsed.instituteId ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const admin = createServiceClient();

    // 1. Institute Login (POST)
    if (req.method === 'POST') {
      const body = await readBoundedJson(req);
      const instituteId =
        typeof body?.instituteId === 'string' ? body.instituteId.trim() : '';
      const passcode = typeof body?.passcode === 'string' ? body.passcode : '';

      if (!instituteId || !passcode) {
        return jsonResponse(
          { error: 'Institute Login ID and passcode are required' },
          400,
        );
      }

      const { data, error } = await admin.rpc('verify_er_institute_login', {
        p_institute_id: instituteId,
        p_passcode: passcode,
      });

      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) {
        return jsonResponse({ error: 'Invalid Institute ID or passcode' }, 401);
      }

      const payload: ErTokenPayload = {
        instituteId: String(row.institute_id),
        hospitalId: row.hospital_id ? String(row.hospital_id) : null,
        instituteName: String(row.institute_name),
        cityId: String(row.city_id),
        exp: Date.now() + 12 * 60 * 60 * 1000,
      };
      const token = await signErToken(payload);

      return jsonResponse({
        token,
        institute: {
          instituteId: payload.instituteId,
          hospitalId: payload.hospitalId,
          instituteName: payload.instituteName,
          cityId: payload.cityId,
        },
      });
    }

    // Require valid Institute ER Token for GET / PATCH
    const session = await verifyErToken(req.headers.get('x-er-token'));
    if (!session) {
      return jsonResponse({ error: 'Institute login required' }, 401);
    }

    // 2. Fetch live pre-alerts from PostgreSQL (GET)
    if (req.method === 'GET') {
      let query = admin
        .from('pre_alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);

      if (session.cityId && session.cityId !== 'all') {
        query = query.eq('city_id', session.cityId);
      }

      const { data, error } = await query;
      if (error) {
        return jsonResponse({ error: 'Failed to load pre-alerts' }, 500);
      }

      return jsonResponse({
        institute: {
          instituteId: session.instituteId,
          hospitalId: session.hospitalId,
          instituteName: session.instituteName,
          cityId: session.cityId,
        },
        alerts: data ?? [],
      });
    }

    // 3. Acknowledge or Flag False Alert (PATCH)
    if (req.method === 'PATCH') {
      const body = await readBoundedJson(req);
      const alertId =
        typeof body?.alertId === 'string' ? body.alertId.trim() : '';
      const action = body?.action;
      if (!alertId || (action !== 'acknowledge' && action !== 'flag_false')) {
        return jsonResponse(
          { error: 'Valid alertId and action required' },
          400,
        );
      }

      const { data: alertRow } = await admin
        .from('pre_alerts')
        .select('*')
        .eq('alert_id', alertId)
        .maybeSingle();

      if (!alertRow) {
        return jsonResponse({ error: 'Pre-alert not found' }, 404);
      }

      const nowIso = new Date().toISOString();
      const actorHash = await hmacSha256Hex(
        getSigningSecret(),
        session.instituteId,
      );

      if (action === 'acknowledge') {
        const bay =
          typeof body?.bay === 'string' && body.bay.trim()
            ? body.bay.trim().slice(0, 40)
            : 'Resus-1';
        await admin
          .from('pre_alerts')
          .update({
            status: 'acknowledged',
            acknowledged_by_hash: actorHash,
            acknowledged_bay: bay,
            acknowledged_at: nowIso,
          })
          .eq('alert_id', alertId);
        await admin.from('pre_alert_audit').insert({
          alert_id: alertId,
          phone_hash: alertRow.phone_hash,
          event_type: 'er_acknowledged',
        });
        return jsonResponse({ status: 'acknowledged', acknowledgedBay: bay });
      }

      await admin
        .from('pre_alerts')
        .update({ status: 'flagged_false' })
        .eq('alert_id', alertId);
      await admin.from('pre_alert_audit').insert({
        alert_id: alertId,
        phone_hash: alertRow.phone_hash,
        event_type: 'er_flagged_false',
      });
      return jsonResponse({ status: 'flagged_false' });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
