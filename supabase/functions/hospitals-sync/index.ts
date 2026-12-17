import {
  CORS_HEADERS,
  createServiceClient,
  jsonResponse,
} from '../_shared/security.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const url = new URL(req.url);
    const districtCode = url.searchParams.get('district_code')?.trim() ?? '';
    const since = url.searchParams.get('since')?.trim() ?? '';
    if (!districtCode || districtCode.length > 32) {
      return jsonResponse({ error: 'district_code is required' }, 400);
    }

    const admin = createServiceClient();
    let query = admin
      .from('hospitals')
      .select(
        'id, name, name_hi, name_mr, area, area_hi, area_mr, city_id, district_code, state_code, lat, lng, emergency_phone, stroke_tier, facility_tier, capabilities, capability_tags, pmjay_empaneled, govt_facility, hfr_id, hv_trust_score, verification_state, data_source, pre_alert_supported, verified, last_verified_at, updated_at',
      )
      .eq('district_code', districtCode)
      .order('updated_at', { ascending: true })
      .limit(200);

    if (since && Number.isFinite(Date.parse(since))) {
      query = query.gt('updated_at', since);
    }

    const { data, error } = await query;
    if (error) {
      return jsonResponse({ error: 'Failed to sync hospitals' }, 500);
    }

    const hospitals = (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      ...(row.name_hi ? { name_hi: row.name_hi } : {}),
      ...(row.name_mr ? { name_mr: row.name_mr } : {}),
      area: row.area,
      ...(row.area_hi ? { area_hi: row.area_hi } : {}),
      ...(row.area_mr ? { area_mr: row.area_mr } : {}),
      cityId: row.city_id,
      districtCode: row.district_code,
      stateCode: row.state_code,
      lat: row.lat,
      lng: row.lng,
      emergencyPhone: row.emergency_phone,
      strokeTier: row.stroke_tier,
      facilityTier: row.facility_tier,
      capabilities: row.capabilities,
      capabilityTags: row.capability_tags,
      pmjayEmpaneled: row.pmjay_empaneled,
      govtFacility: row.govt_facility,
      ...(row.hfr_id ? { hfrId: row.hfr_id } : {}),
      hvTrustScore: row.hv_trust_score,
      verificationState: row.verification_state,
      dataSource: row.data_source,
      preAlertSupported: row.pre_alert_supported,
      verified: row.verified,
      ...(row.last_verified_at
        ? { lastVerifiedAtIso: row.last_verified_at }
        : {}),
    }));

    return jsonResponse(
      {
        districtCode,
        cursorIso: new Date().toISOString(),
        hospitals,
      },
      200,
      { 'Cache-Control': 'public, max-age=60' },
    );
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
