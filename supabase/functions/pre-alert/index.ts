import { evaluatePreAlertSecurity } from '../_shared/hvTrust.ts';
import {
  CORS_HEADERS,
  consumeRateLimit,
  createServiceClient,
  hmacSha256Hex,
  jsonResponse,
  readBoundedJson,
  requireOtpActor,
  verifyTurnstileToken,
} from '../_shared/security.ts';

const RETRACT_WINDOW_MS = 10_000;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const admin = createServiceClient();
    const actor = await requireOtpActor(req, admin);
    if (!actor) {
      return jsonResponse(
        {
          error: 'OTP authentication required for automated pre-alert',
          bypassTel108Gate: true,
        },
        401,
      );
    }

    const body = await readBoundedJson(req);
    if (!body) {
      return jsonResponse({ error: 'Invalid or oversized payload' }, 400);
    }

    const nowIso = new Date().toISOString();
    const hmacSecret =
      Deno.env.get('AUDIT_HMAC_SECRET') ?? 'prana108-default-audit-salt';
    const ipHash = await hmacSha256Hex(
      hmacSecret,
      req.headers.get('x-forwarded-for') ?? 'unknown',
    );

    if (req.method === 'PATCH') {
      const alertId =
        typeof body.alertId === 'string' ? body.alertId.trim() : '';
      const action = body.action;
      const { data: alertRow } = await admin
        .from('pre_alerts')
        .select('*')
        .eq('alert_id', alertId)
        .maybeSingle();

      if (!alertRow) {
        return jsonResponse({ error: 'Pre-alert not found' }, 404);
      }

      if (action === 'retract' && alertRow.phone_hash === actor.phoneHash) {
        const ageMs = Date.now() - Date.parse(alertRow.created_at);
        if (ageMs > RETRACT_WINDOW_MS) {
          return jsonResponse({ error: '10s retract window expired' }, 409);
        }
        await admin
          .from('pre_alerts')
          .update({ status: 'retracted_by_user' })
          .eq('alert_id', alertId);
        await admin.from('pre_alert_audit').insert({
          alert_id: alertId,
          phone_hash: actor.phoneHash,
          device_hash: actor.deviceHash,
          ip_hash: ipHash,
          event_type: 'retracted',
        });
        return jsonResponse({ status: 'retracted_by_user' });
      }

      if (!actor.isErAdmin) {
        return jsonResponse({ error: 'ER Admin authority required' }, 403);
      }

      if (action === 'acknowledge') {
        const bay =
          typeof body.bay === 'string' ? body.bay.slice(0, 40) : 'Resus-1';
        await admin
          .from('pre_alerts')
          .update({
            status: 'acknowledged',
            acknowledged_by_hash: actor.phoneHash,
            acknowledged_bay: bay,
            acknowledged_at: nowIso,
          })
          .eq('alert_id', alertId);
        await admin.from('pre_alert_audit').insert({
          alert_id: alertId,
          phone_hash: actor.phoneHash,
          device_hash: actor.deviceHash,
          ip_hash: ipHash,
          event_type: 'er_acknowledged',
        });
        return jsonResponse({ status: 'acknowledged', acknowledgedBay: bay });
      }

      if (action === 'flag_false') {
        const outcome =
          body.erFeedbackOutcome === 'GENUINE_MISTAKE_NON_URGENT'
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
          isTrainingDemo: false,
          nowIso,
          erFeedbackOutcome: outcome,
        });

        await admin.from('caller_trust_profiles').upsert({
          phone_hash: alertRow.phone_hash,
          trust_tier: sec.updatedTrustTier ?? 'otp_verified',
          false_alert_strikes: sec.updatedStrikeCount,
          cooldown_until: sec.cooldownUntilIso ?? null,
          updated_at: nowIso,
        });
        await admin
          .from('pre_alerts')
          .update({ status: 'flagged_false' })
          .eq('alert_id', alertId);
        await admin.from('pre_alert_audit').insert({
          alert_id: alertId,
          phone_hash: alertRow.phone_hash,
          device_hash: actor.deviceHash,
          ip_hash: ipHash,
          event_type: 'er_flagged_false',
          anomaly_reasons: sec.reasons,
        });
        return jsonResponse({ status: 'flagged_false', security: sec });
      }

      return jsonResponse({ error: 'Unsupported PATCH action' }, 400);
    }

    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const turnstileOk = await verifyTurnstileToken(
      req.headers.get('x-turnstile-token'),
      req.headers.get('x-forwarded-for'),
    );
    if (!turnstileOk) {
      return jsonResponse({ error: 'Turnstile challenge failed' }, 403);
    }

    const rateOk = await consumeRateLimit(
      admin,
      `prealert:${actor.phoneHash}`,
      5,
      900,
    );
    if (!rateOk) {
      return jsonResponse(
        { error: 'Rate limit exceeded', bypassTel108Gate: true },
        429,
      );
    }

    const isTrainingDemo = Boolean(body.isTrainingDemo);
    const targetHospitalId =
      typeof body.targetHospitalId === 'string'
        ? body.targetHospitalId.trim()
        : '';

    const { data: callerRow } = await admin
      .from('caller_trust_profiles')
      .upsert(
        {
          phone_hash: actor.phoneHash,
          device_hash: actor.deviceHash,
          last_otp_verified_at: nowIso,
        },
        { onConflict: 'phone_hash', ignoreDuplicates: true },
      )
      .select('*')
      .single();

    const twoMinAgo = new Date(Date.now() - 120_000).toISOString();
    const fifteenMinAgo = new Date(Date.now() - 900_000).toISOString();

    const [{ count: callerRecent }, { data: hospBurst }, { data: hospRow }] =
      await Promise.all([
        admin
          .from('pre_alerts')
          .select('*', { count: 'exact', head: true })
          .eq('phone_hash', actor.phoneHash)
          .gte('created_at', fifteenMinAgo),
        targetHospitalId
          ? admin
              .from('pre_alerts')
              .select('phone_hash')
              .eq('target_hospital_id', targetHospitalId)
              .gte('created_at', twoMinAgo)
          : Promise.resolve({ data: [] as Array<{ phone_hash: string }> }),
        targetHospitalId
          ? admin
              .from('hospitals')
              .select('lat, lng')
              .eq('id', targetHospitalId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    const distinctBurstAccounts = new Set(
      (hospBurst ?? []).map((r) => r.phone_hash),
    ).size;

    const security = evaluatePreAlertSecurity({
      caller: {
        isOtpVerified: true,
        maskedPhone: null,
        trustTier: callerRow?.trust_tier ?? 'otp_verified',
        falseAlertStrikes: callerRow?.false_alert_strikes ?? 0,
        cooldownUntilIso: callerRow?.cooldown_until ?? null,
      },
      targetHospitalId,
      hospitalLat: hospRow?.lat ?? 0,
      hospitalLng: hospRow?.lng ?? 0,
      ...(typeof body.approxLat === 'number'
        ? { callerLat: body.approxLat }
        : {}),
      ...(typeof body.approxLng === 'number'
        ? { callerLng: body.approxLng }
        : {}),
      recentCallerAlerts15Min: callerRecent ?? 0,
      distinctAccountsTargetingHospital2Min: distinctBurstAccounts,
      totalAlertsTargetingHospital2Min: hospBurst?.length ?? 0,
      isTrainingDemo,
      nowIso,
    });

    const alertId =
      typeof body.alertId === 'string' && body.alertId
        ? body.alertId.slice(0, 64)
        : crypto.randomUUID();
    const referenceCode = `PRANA-${alertId.slice(0, 6).toUpperCase()}`;

    if (security.decision === 'BLOCK_COOLDOWN') {
      await admin.from('pre_alert_audit').insert({
        alert_id: alertId,
        phone_hash: actor.phoneHash,
        device_hash: actor.deviceHash,
        ip_hash: ipHash,
        event_type: 'blocked_cooldown',
        anomaly_reasons: security.reasons,
      });
      return jsonResponse({ status: 'blocked', security }, 429);
    }

    const dbStatus = isTrainingDemo ? 'demo_simulated' : 'dispatched';
    await admin.from('pre_alerts').insert({
      alert_id: alertId,
      reference_code: referenceCode,
      phone_hash: actor.phoneHash,
      target_hospital_id: targetHospitalId || null,
      target_hospital_name:
        typeof body.targetHospitalName === 'string'
          ? body.targetHospitalName.slice(0, 120)
          : null,
      city_id:
        typeof body.cityId === 'string' ? body.cityId.slice(0, 64) : 'pune',
      emergency_type: body.emergencyType,
      acuity_tier: body.acuityTier,
      approx_lat: typeof body.approxLat === 'number' ? body.approxLat : null,
      approx_lng: typeof body.approxLng === 'number' ? body.approxLng : null,
      clinical_flags: Array.isArray(body.clinicalFlags)
        ? body.clinicalFlags.slice(0, 20)
        : [],
      er_briefing_summary:
        typeof body.erBriefingSummary === 'string'
          ? body.erBriefingSummary.slice(0, 500)
          : '',
      timeline_events: Array.isArray(body.timelineEvents)
        ? body.timelineEvents.slice(0, 20)
        : [],
      status: dbStatus,
      anomaly_hold_verify: security.anomalyHoldVerify,
      anomaly_reasons: security.reasons,
      is_training_demo: isTrainingDemo,
    });

    await admin.from('pre_alert_audit').insert({
      alert_id: alertId,
      phone_hash: actor.phoneHash,
      device_hash: actor.deviceHash,
      ip_hash: ipHash,
      event_type: security.anomalyHoldVerify ? 'anomaly_held' : 'dispatched',
      anomaly_reasons: security.reasons,
    });

    // Optional Open Pre-Alert Webhook v1 for State 108 EMRI CAD / HIS interop
    const emriWebhookUrl = Deno.env.get('EMRI_108_WEBHOOK_URL') ?? '';
    if (emriWebhookUrl && !isTrainingDemo && !security.anomalyHoldVerify) {
      const webhookPayload = {
        schema: 'prana108.pre_alert_v1',
        alertId,
        referenceCode,
        emergencyType: body.emergencyType,
        acuityTier: body.acuityTier,
        targetHospitalId,
        clinicalFlags: body.clinicalFlags ?? [],
        erBriefingSummary: body.erBriefingSummary ?? '',
        timestampIso: nowIso,
      };
      void fetch(emriWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(webhookPayload),
      }).catch(() => {});
    }

    return jsonResponse({
      alertId,
      referenceCode,
      status: dbStatus,
      anomalyHoldVerify: security.anomalyHoldVerify,
      security,
    });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
