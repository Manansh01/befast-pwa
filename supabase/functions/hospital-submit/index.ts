import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  extractClientIp,
  jsonResponse,
  readBoundedJson,
  requireOtpActor,
  verifyTurnstileToken,
} from '../_shared/security.ts';

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const admin = createServiceClient();
    const actor = await requireOtpActor(req, admin);
    if (!actor) {
      return jsonResponse(
        { error: 'Phone OTP authentication required to add hospitals' },
        401,
      );
    }

    const turnstileOk = await verifyTurnstileToken(
      req.headers.get('x-turnstile-token'),
      extractClientIp(req),
    );
    if (!turnstileOk) {
      return jsonResponse({ error: 'Turnstile challenge failed' }, 403);
    }

    const allowed = await consumeRateLimit(
      admin,
      `submit:${actor.phoneHash}`,
      5,
      3600,
    );
    if (!allowed) {
      return jsonResponse({ error: 'Submission rate limit exceeded' }, 429);
    }

    const body = await readBoundedJson(req);
    if (!body) {
      return jsonResponse({ error: 'Invalid or oversized payload' }, 400);
    }

    const name = cleanStr(body.name, 120);
    const cityId = cleanStr(body.cityId, 64);
    const districtCode = cleanStr(body.districtCode, 32) || 'CUSTOM';
    const stateCode = cleanStr(body.stateCode, 16) || 'IN';
    const area = cleanStr(body.area, 100);
    const rawPhone = cleanStr(body.emergencyPhone, 20).replace(/[^\d+]/g, '');
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (
      !name ||
      !cityId ||
      !area ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 6 ||
      lat > 38 ||
      lng < 68 ||
      lng > 98
    ) {
      return jsonResponse(
        { error: 'Invalid hospital details or out-of-India coordinates' },
        400,
      );
    }

    const phone = /^\+?\d{3,15}$/.test(rawPhone) ? rawPhone : '108';
    const tier =
      body.facilityTier === 'tertiary_comprehensive' ||
      body.facilityTier === 'district_secondary' ||
      body.facilityTier === 'chc_phc_basic'
        ? body.facilityTier
        : 'chc_phc_basic';

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `comm-${cityId}-${slug}-${Date.now().toString(36)}`;

    // Strict Split Authority: Community submissions start unverified with basic stabilization
    // only; tertiary capability certifications require ER Admin / HFR verification.
    const { data, error } = await admin
      .from('hospitals')
      .insert({
        id,
        name,
        area,
        city_id: cityId,
        district_code: districtCode,
        state_code: stateCode,
        lat,
        lng,
        emergency_phone: phone,
        stroke_tier: 'primary',
        facility_tier: actor.isErAdmin ? tier : 'chc_phc_basic',
        capabilities:
          cleanStr(body.notes, 200) ||
          'Community submitted — emergency confirmation pending',
        capability_tags: ['stabilization_basic'],
        pmjay_empaneled: Boolean(body.pmjayEmpaneled),
        govt_facility: Boolean(body.govtFacility),
        hv_trust_score: actor.isErAdmin ? 90 : 45,
        verification_state: actor.isErAdmin ? 'er_verified' : 'unverified',
        data_source: actor.isErAdmin ? 'er_admin' : 'community',
        verified: actor.isErAdmin,
      })
      .select('*')
      .single();

    if (error || !data) {
      return jsonResponse({ error: 'Database insert failed' }, 500);
    }

    return jsonResponse({ hospital: data }, 201);
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
