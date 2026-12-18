import { evaluatePreAlertSecurity } from '../_shared/hvTrust.ts';
import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  extractClientIp,
  getAuditHmacSecret,
  getErDeskSigningSecret,
  hmacSha256Hex,
  jsonResponse,
  readBoundedJson,
  timingSafeEqualHex,
} from '../_shared/security.ts';

interface ErTokenPayload {
  instituteId: string;
  hospitalId: string | null;
  instituteName: string;
  cityId: string;
  exp: number;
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

async function signErToken(
  payload: ErTokenPayload,
  secret: string,
): Promise<string> {
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, encoded);
  return `${encoded}.${sig}`;
}

async function verifyErToken(
  token: string | null,
  secret: string,
): Promise<ErTokenPayload | null> {
  if (!token) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = await hmacSha256Hex(secret, encoded);
  if (!timingSafeEqualHex(sig.toLowerCase(), expectedSig.toLowerCase())) {
    return null;
  }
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
    const signingSecret = await getErDeskSigningSecret();
    const auditSecret = await getAuditHmacSecret();
    const clientIp = extractClientIp(req);
    const ipHash = await hmacSha256Hex(auditSecret, clientIp);

    // 1. Institute Login (POST) — strictly rate limited against brute force
    if (req.method === 'POST') {
      const loginAllowed = await consumeRateLimit(
        admin,
        `er-login:${ipHash}`,
        10,
        300,
      );
      if (!loginAllowed) {
        return jsonResponse(
          { error: 'Too many login attempts. Please wait 5 minutes.' },
          429,
        );
      }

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
      const token = await signErToken(payload, signingSecret);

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
    const session = await verifyErToken(
      req.headers.get('x-er-token'),
      signingSecret,
    );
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
      if (session.hospitalId && /^[a-z0-9-]+$/i.test(session.hospitalId)) {
        query = query.or(
          `target_hospital_id.eq.${session.hospitalId},target_hospital_id.is.null`,
        );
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

    // 3. Acknowledge or Flag False Alert (PATCH) — enforce institute city/hospital scope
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

      const { data: alertRow, error: fetchError } = await admin
        .from('pre_alerts')
        .select('*')
        .eq('alert_id', alertId)
        .maybeSingle();

      if (fetchError) {
        return jsonResponse({ error: 'Failed to fetch pre-alert' }, 500);
      }
      if (!alertRow) {
        return jsonResponse({ error: 'Pre-alert not found' }, 404);
      }

      if (
        session.cityId &&
        session.cityId !== 'all' &&
        alertRow.city_id !== session.cityId
      ) {
        return jsonResponse(
          { error: 'Alert belongs to another city ER desk' },
          403,
        );
      }
      if (
        session.hospitalId &&
        alertRow.target_hospital_id &&
        alertRow.target_hospital_id !== session.hospitalId
      ) {
        return jsonResponse(
          { error: 'Alert is assigned to a different receiving hospital' },
          403,
        );
      }

      const nowIso = new Date().toISOString();
      const actorHash = await hmacSha256Hex(auditSecret, session.instituteId);

      if (action === 'acknowledge') {
        const bay =
          typeof body?.bay === 'string' && body.bay.trim()
            ? body.bay.trim().slice(0, 40)
            : 'Resus-1';
        const { error: updErr } = await admin
          .from('pre_alerts')
          .update({
            status: 'acknowledged',
            acknowledged_by_hash: actorHash,
            acknowledged_bay: bay,
            acknowledged_at: nowIso,
          })
          .eq('alert_id', alertId);
        if (updErr) {
          return jsonResponse({ error: 'Failed to update pre-alert' }, 500);
        }

        const { error: auditErr } = await admin.from('pre_alert_audit').insert({
          alert_id: alertId,
          phone_hash: alertRow.phone_hash,
          ip_hash: ipHash,
          event_type: 'er_acknowledged',
        });
        if (auditErr) {
          return jsonResponse({ error: 'Failed to record audit log' }, 500);
        }

        return jsonResponse({ status: 'acknowledged', acknowledgedBay: bay });
      }

      // Flag false alert + enforce HV-Trust anti-swatting strike progression
      const outcome =
        body?.erFeedbackOutcome === 'GENUINE_MISTAKE_NON_URGENT'
          ? 'GENUINE_MISTAKE_NON_URGENT'
          : 'MALICIOUS_FALSE_ALARM';

      const { data: callerProfile } = await admin
        .from('caller_trust_profiles')
        .select('*')
        .eq('phone_hash', alertRow.phone_hash)
        .maybeSingle();

      const sec = evaluatePreAlertSecurity({
        caller: {
          isOtpVerified: true,
          maskedPhone: null,
          trustTier: callerProfile?.trust_tier ?? 'otp_verified',
          falseAlertStrikes: callerProfile?.false_alert_strikes ?? 0,
          cooldownUntilIso: callerProfile?.cooldown_until ?? null,
        },
        targetHospitalId: alertRow.target_hospital_id ?? '',
        hospitalLat: 0,
        hospitalLng: 0,
        recentCallerAlerts15Min: 0,
        distinctAccountsTargetingHospital2Min: 0,
        totalAlertsTargetingHospital2Min: 0,
        isTrainingDemo: Boolean(alertRow.is_training_demo),
        nowIso,
        erFeedbackOutcome: outcome,
      });

      if (!alertRow.is_training_demo) {
        const { error: profileErr } = await admin
          .from('caller_trust_profiles')
          .upsert({
            phone_hash: alertRow.phone_hash,
            trust_tier: sec.updatedTrustTier ?? 'otp_verified',
            false_alert_strikes: sec.updatedStrikeCount,
            cooldown_until: sec.cooldownUntilIso ?? null,
            updated_at: nowIso,
          });
        if (profileErr) {
          return jsonResponse({ error: 'Failed to update caller trust' }, 500);
        }
      }

      const { error: flagErr } = await admin
        .from('pre_alerts')
        .update({ status: 'flagged_false' })
        .eq('alert_id', alertId);
      if (flagErr) {
        return jsonResponse({ error: 'Failed to flag pre-alert' }, 500);
      }

      const { error: auditErr } = await admin.from('pre_alert_audit').insert({
        alert_id: alertId,
        phone_hash: alertRow.phone_hash,
        ip_hash: ipHash,
        event_type: 'er_flagged_false',
        anomaly_reasons: sec.reasons,
      });
      if (auditErr) {
        return jsonResponse({ error: 'Failed to log false alert audit' }, 500);
      }

      return jsonResponse({ status: 'flagged_false', security: sec });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
