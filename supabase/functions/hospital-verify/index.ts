import { evaluateHospitalTrust } from '../_shared/hvTrust.ts';
import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  jsonResponse,
  readBoundedJson,
  requireOtpActor,
} from '../_shared/security.ts';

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
    if (!body || typeof body.hospitalId !== 'string') {
      return jsonResponse({ error: 'Invalid verification payload' }, 400);
    }

    const hospitalId = body.hospitalId.trim();
    const { data: hospitalRow } = await admin
      .from('hospitals')
      .select('*')
      .eq('id', hospitalId)
      .maybeSingle();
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

    const actorRole = actor.isErAdmin ? 'er_admin' : 'otp_community';
    const actorTrustTier = actor.isErAdmin ? 'er_admin' : 'otp_verified';

    await admin.from('hospital_verifications').insert({
      hospital_id: hospitalId,
      actor_hash: actor.phoneHash,
      actor_role: actorRole,
      actor_trust_tier: actorTrustTier,
      action_type: actionType,
      proposed_phone:
        typeof body.proposedPhone === 'string'
          ? body.proposedPhone.slice(0, 20)
          : null,
      proposed_lat:
        typeof body.proposedLat === 'number' ? body.proposedLat : null,
      proposed_lng:
        typeof body.proposedLng === 'number' ? body.proposedLng : null,
      proposed_capabilities: Array.isArray(body.proposedCapabilities)
        ? body.proposedCapabilities.slice(0, 8)
        : null,
      reporter_lat:
        typeof body.reporterLat === 'number' ? body.reporterLat : null,
      reporter_lng:
        typeof body.reporterLng === 'number' ? body.reporterLng : null,
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 240) : null,
    });

    const cutoffIso = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const { data: recentRows } = await admin
      .from('hospital_verifications')
      .select('*')
      .eq('hospital_id', hospitalId)
      .gte('created_at', cutoffIso)
      .order('created_at', { ascending: false })
      .limit(100);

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
      nowIso: new Date().toISOString(),
    });

    const patch: Record<string, unknown> = {
      hv_trust_score: trustResult.hvTrustScore,
      verification_state: trustResult.verificationState,
      verified: trustResult.verificationState === 'er_verified',
      updated_at: new Date().toISOString(),
    };
    if (trustResult.approvedPhoneUpdate) {
      patch.emergency_phone = trustResult.approvedPhoneUpdate;
    }
    if (trustResult.approvedPinUpdate) {
      patch.lat = trustResult.approvedPinUpdate.lat;
      patch.lng = trustResult.approvedPinUpdate.lng;
    }
    if (trustResult.approvedCapabilitiesUpdate && actor.isErAdmin) {
      patch.capability_tags = trustResult.approvedCapabilitiesUpdate;
      patch.last_verified_at = new Date().toISOString();
    }

    await admin.from('hospitals').update(patch).eq('id', hospitalId);

    return jsonResponse({ trustResult });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
