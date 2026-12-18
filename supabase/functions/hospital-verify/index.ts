import { evaluateHospitalTrust } from '../_shared/hvTrust.ts';
import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  jsonResponse,
  readBoundedJson,
  requireOtpActor,
} from '../_shared/security.ts';

const VALID_CAPABILITIES = new Set([
  'stroke_center',
  'thrombectomy_24x7',
  'cath_lab_24x7',
  'respiratory_icu',
  'trauma_level_1',
  'stabilization_basic',
]);

function isIndiaCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6 &&
    lat <= 38 &&
    lng >= 68 &&
    lng <= 98
  );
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
        { error: 'Phone OTP authentication required to verify hospitals' },
        401,
      );
    }

    const allowed = await consumeRateLimit(
      admin,
      `verify:${actor.phoneHash}`,
      15,
      3600,
    );
    if (!allowed) {
      return jsonResponse({ error: 'Verification rate limit exceeded' }, 429);
    }

    const body = await readBoundedJson(req);
    if (
      !body ||
      typeof body.hospitalId !== 'string' ||
      !body.hospitalId.trim()
    ) {
      return jsonResponse({ error: 'Invalid verification payload' }, 400);
    }

    const hospitalId = body.hospitalId.trim();
    const { data: hospitalRow, error: hospitalFetchErr } = await admin
      .from('hospitals')
      .select('*')
      .eq('id', hospitalId)
      .maybeSingle();

    if (hospitalFetchErr) {
      return jsonResponse({ error: 'Failed to look up hospital' }, 500);
    }
    if (!hospitalRow) {
      return jsonResponse({ error: 'Hospital not found' }, 404);
    }

    const actionType = body.actionType;
    if (
      actionType !== 'confirm_open' &&
      actionType !== 'report_phone_bad' &&
      actionType !== 'report_closed' &&
      actionType !== 'propose_pin_fix' &&
      actionType !== 'edit_capabilities'
    ) {
      return jsonResponse({ error: 'Unsupported verification action' }, 400);
    }

    let proposedLat: number | null = null;
    let proposedLng: number | null = null;
    if (body.proposedLat !== undefined || body.proposedLng !== undefined) {
      if (!isIndiaCoord(body.proposedLat, body.proposedLng)) {
        return jsonResponse(
          { error: 'Proposed coordinates must fall within India bounds' },
          400,
        );
      }
      proposedLat = body.proposedLat as number;
      proposedLng = body.proposedLng as number;
    }

    let proposedPhone: string | null = null;
    if (typeof body.proposedPhone === 'string' && body.proposedPhone.trim()) {
      const cleanedPhone = body.proposedPhone
        .replace(/[^\d+]/g, '')
        .slice(0, 20);
      if (!/^\+?\d{7,15}$/.test(cleanedPhone)) {
        return jsonResponse({ error: 'Invalid proposed phone number' }, 400);
      }
      proposedPhone = cleanedPhone;
    }

    const proposedCapabilities = Array.isArray(body.proposedCapabilities)
      ? body.proposedCapabilities
          .filter(
            (c): c is string =>
              typeof c === 'string' && VALID_CAPABILITIES.has(c),
          )
          .slice(0, 8)
      : null;

    const actorRole = actor.isErAdmin ? 'er_admin' : 'otp_community';
    const actorTrustTier = actor.isErAdmin ? 'er_admin' : 'otp_verified';

    const { error: insertErr } = await admin
      .from('hospital_verifications')
      .insert({
        hospital_id: hospitalId,
        actor_hash: actor.phoneHash,
        actor_role: actorRole,
        actor_trust_tier: actorTrustTier,
        action_type: actionType,
        proposed_phone: proposedPhone,
        proposed_lat: proposedLat,
        proposed_lng: proposedLng,
        proposed_capabilities:
          proposedCapabilities && proposedCapabilities.length > 0
            ? proposedCapabilities
            : null,
        reporter_lat: isIndiaCoord(body.reporterLat, body.reporterLng)
          ? (body.reporterLat as number)
          : null,
        reporter_lng: isIndiaCoord(body.reporterLat, body.reporterLng)
          ? (body.reporterLng as number)
          : null,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 240) : null,
      });

    if (insertErr) {
      return jsonResponse(
        { error: 'Failed to record verification report' },
        500,
      );
    }

    const cutoffIso = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const { data: recentRows, error: recentErr } = await admin
      .from('hospital_verifications')
      .select('*')
      .eq('hospital_id', hospitalId)
      .gte('created_at', cutoffIso)
      .order('created_at', { ascending: false })
      .limit(100);

    if (recentErr) {
      return jsonResponse(
        { error: 'Failed to compute verification consensus' },
        500,
      );
    }

    const nowIso = new Date().toISOString();
    const trustResult = evaluateHospitalTrust({
      hospital: {
        dataSource: hospitalRow.data_source,
        verificationState: hospitalRow.verification_state,
        hvTrustScore: hospitalRow.hv_trust_score,
        lastVerifiedAtIso: hospitalRow.last_verified_at,
        lat: hospitalRow.lat,
        lng: hospitalRow.lng,
        capabilityTags: hospitalRow.capability_tags,
      },
      reports: (recentRows ?? []).map((r) => ({
        reportId: r.id,
        actorHash: r.actor_hash,
        actorRole: r.actor_role,
        actorTrustTier: r.actor_trust_tier,
        actionType: r.action_type,
        createdAtIso: r.created_at,
        ...(typeof r.reporter_lat === 'number'
          ? { reporterLat: r.reporter_lat }
          : {}),
        ...(typeof r.reporter_lng === 'number'
          ? { reporterLng: r.reporter_lng }
          : {}),
        ...(r.proposed_phone ? { proposedPhone: r.proposed_phone } : {}),
        ...(typeof r.proposed_lat === 'number'
          ? { proposedLat: r.proposed_lat }
          : {}),
        ...(typeof r.proposed_lng === 'number'
          ? { proposedLng: r.proposed_lng }
          : {}),
        ...(Array.isArray(r.proposed_capabilities)
          ? { proposedCapabilities: r.proposed_capabilities }
          : {}),
      })),
      nowIso,
    });

    const patch: Record<string, unknown> = {
      hv_trust_score: trustResult.hvTrustScore,
      verification_state: trustResult.verificationState,
      verified: trustResult.verificationState === 'er_verified',
      updated_at: nowIso,
    };
    if (trustResult.approvedPhoneUpdate) {
      patch.emergency_phone = trustResult.approvedPhoneUpdate;
    }
    if (trustResult.approvedPinUpdate) {
      patch.lat = trustResult.approvedPinUpdate.lat;
      patch.lng = trustResult.approvedPinUpdate.lng;
    }
    if (actor.isErAdmin && actionType === 'confirm_open') {
      patch.last_verified_at = nowIso;
    }
    if (trustResult.approvedCapabilitiesUpdate && actor.isErAdmin) {
      patch.capability_tags = trustResult.approvedCapabilitiesUpdate;
      patch.last_verified_at = nowIso;
    }

    const { error: updateErr } = await admin
      .from('hospitals')
      .update(patch)
      .eq('id', hospitalId);

    if (updateErr) {
      return jsonResponse({ error: 'Failed to update hospital trust' }, 500);
    }

    return jsonResponse({ trustResult });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
