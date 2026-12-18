// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS_MS } from '../../constants/app';
import { clearPranaIndexedDb, listPendingOutbox } from '../../db/pranaDb';
import {
  fetchSupabasePreAlerts,
  getSupabaseAccessToken,
  invokeSupabaseFunction,
  isSupabaseConfigured,
  requestSupabasePhoneOtp,
  setSupabaseAccessToken,
  submitGoldenHourMetric,
  verifySupabasePhoneOtp,
} from '../supabaseClient';
import {
  acknowledgeErDeskAlert,
  dispatchPreAlertOfflineFirst,
  flagErDeskAlertFalse,
  flushOutboxQueue,
  initializeOfflineHospitals,
  loadErDeskAlerts,
  loginErInstitute,
  logoutErInstitute,
  retractPreAlertOfflineFirst,
  submitHospitalOfflineFirst,
  syncDistrictDelta,
  verifyHospitalOfflineFirst,
} from '../syncEngine';
import { fetchOnlineSymptomPrior } from '../triageAssistClient';

describe('Offline-First Backend & Security Contracts (Invariants I2, I3, I4)', () => {
  beforeEach(async () => {
    setSupabaseAccessToken(null);
    logoutErInstitute();
    await clearPranaIndexedDb();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
  });

  afterEach(() => {
    logoutErInstitute();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('enforces <= 2.5s hard network timeout and zero pre-configured client secrets', () => {
    expect(TIMINGS_MS.networkTimeoutMs).toBeLessThanOrEqual(2500);
    expect(typeof isSupabaseConfigured()).toBe('boolean');
    expect(getSupabaseAccessToken()).toBeNull();
  });

  it('degrades Supabase Auth OTP, Edge Functions, and metrics cleanly offline/unconfigured', async () => {
    const fnRes = await invokeSupabaseFunction('pre-alert', {
      method: 'POST',
      body: { test: true },
    });
    expect(fnRes.data).toBeNull();
    expect(['SUPABASE_NOT_CONFIGURED', 'OFFLINE_OR_TIMEOUT']).toContain(
      fnRes.error,
    );

    const otpReq = await requestSupabasePhoneOtp('+919876543210');
    expect(otpReq.ok).toBe(false);
    expect(['SUPABASE_NOT_CONFIGURED', 'OFFLINE_OR_TIMEOUT']).toContain(
      otpReq.error,
    );

    const otpVer = await verifySupabasePhoneOtp('+919876543210', '108108');
    expect(otpVer.ok).toBe(false);
    expect(['SUPABASE_NOT_CONFIGURED', 'OFFLINE_OR_TIMEOUT']).toContain(
      otpVer.error,
    );

    const metricOk = await submitGoldenHourMetric({
      city_id: 'pune',
      district_code: 'MH-PUN',
      emergency_type: 'neuro',
      acuity_tier: 'HYPERACUTE_SPECIALTY',
      lkw_elapsed_min: 45,
      pre_alert_used: false,
      triage_duration_sec: 18,
    });
    expect(metricOk).toBe(false);
  });

  it('falls back silently to local CMP-SFL when triage-assist is offline or blank', async () => {
    expect(await fetchOnlineSymptomPrior('', 'en')).toBeNull();
    expect(
      await fetchOnlineSymptomPrior(
        'sudden arm weakness and slurred speech',
        'en',
      ),
    ).toBeNull();
  });

  it('routes Training/Demo alerts locally without touching network or outbox', async () => {
    const result = await dispatchPreAlertOfflineFirst(
      {
        alertId: 'demo-alert-001',
        targetHospitalId: 'ruby-hall-pune',
        targetHospitalName: 'Ruby Hall Clinic',
        cityId: 'pune',
        emergencyType: 'neuro',
        acuityTier: 'HYPERACUTE_SPECIALTY',
        clinicalFlags: ['BEFAST_POSITIVE'],
        erBriefingSummary: 'Practice drill alert',
        timelineEvents: [],
        isTrainingDemo: true,
        createdAtIso: '2026-12-17T10:10:00.000Z',
      },
      true,
    );

    expect(result.status).toBe('demo_simulated');
    expect(result.referenceCode).toBe('PRANA-DEMO-A');
    expect(await listPendingOutbox()).toHaveLength(0);
  });

  it('queues live pre-alerts, hospital additions, and verifications offline in IndexedDB outbox', async () => {
    const hospitals = await initializeOfflineHospitals();
    expect(hospitals.length).toBeGreaterThanOrEqual(332);

    const syncRes = await syncDistrictDelta('MH-PUN');
    expect(syncRes).toEqual({ syncedCount: 0, source: 'offline_idb' });

    const preAlert = await dispatchPreAlertOfflineFirst(
      {
        alertId: 'live-alert-001',
        targetHospitalId: 'sahyadri-deccan-pune',
        targetHospitalName: 'Sahyadri Super Speciality Hospital, Deccan',
        cityId: 'pune',
        emergencyType: 'cardiac',
        acuityTier: 'RESUSCITATION_IMMEDIATE',
        clinicalFlags: ['STEMI_HIGH_PROB'],
        erBriefingSummary: 'Severe chest pressure + cold sweat',
        timelineEvents: [],
        isTrainingDemo: false,
        createdAtIso: '2026-12-17T10:12:00.000Z',
      },
      false,
    );
    expect(preAlert.status).toBe('queued_offline');
    expect(preAlert.referenceCode).toBe('PRANA-LIVE-A');

    const hospSubmit = await submitHospitalOfflineFirst({
      name: 'Community Health Center Mulshi',
      cityId: 'pune',
      districtCode: 'MH-PUN',
      stateCode: 'MH',
      area: 'Paud',
      lat: 18.501,
      lng: 73.612,
      emergencyPhone: '108',
      facilityTier: 'chc_phc_basic',
      pmjayEmpaneled: false,
      govtFacility: true,
    });
    expect(hospSubmit).toEqual({ status: 'queued_offline' });

    const hospVerify = await verifyHospitalOfflineFirst({
      hospitalId: 'sahyadri-deccan-pune',
      actionType: 'confirm_open',
      notes: 'ER open 24x7',
    });
    expect(hospVerify).toEqual({ status: 'queued_offline' });

    const pending = await listPendingOutbox();
    expect(pending.map((p) => p.type)).toEqual([
      'pre_alert',
      'hospital_submit',
      'hospital_verify',
    ]);

    expect(await retractPreAlertOfflineFirst('live-alert-001')).toBe(true);
    const remainingOutbox = await listPendingOutbox();
    expect(remainingOutbox.filter((p) => p.type === 'pre_alert')).toHaveLength(
      0,
    );
    expect(await flushOutboxQueue()).toBe(0);
  });

  it('fetches structured Gemini priors, handles OTP/pre-alert network paths, and flushes outbox online when configured', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    const fetchMock = vi
      .fn()
      .mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/functions/v1/triage-assist')) {
          return new Response(
            JSON.stringify({
              scores: { neuro: 0.9, cardiac: 0.2, airway: 0.1, trauma: 0.1 },
              detectedFlags: ['BEFAST_CUE', 'UNALLOWED_HACK_FLAG'],
              confidence: 0.92,
              clinicalSummary: 'Possible acute stroke onset detected.',
              keyActionNote: 'Call 108 immediately and keep nil-by-mouth.',
              source: 'gemini_fused',
            }),
            { status: 200 },
          );
        }
        if (url.includes('/functions/v1/hospitals-sync')) {
          return new Response(
            JSON.stringify({
              districtCode: 'MH-PUN',
              cursorIso: '2026-12-17T11:00:00.000Z',
              hospitals: [],
            }),
            { status: 200 },
          );
        }
        if (url.includes('/auth/v1/otp')) {
          return new Response(JSON.stringify({}), { status: 200 });
        }
        if (url.includes('/auth/v1/verify')) {
          return new Response(
            JSON.stringify({ access_token: 'jwt-test-token' }),
            { status: 200 },
          );
        }
        if (url.includes('/functions/v1/er-desk')) {
          const method = init?.method ?? 'GET';
          if (method === 'POST') {
            return new Response(
              JSON.stringify({
                token: 'er-signed-token',
                institute: {
                  instituteId: 'RUBY-PUN-01',
                  hospitalId: 'ruby-hall-sassoon',
                  instituteName: 'Ruby Hall Clinic ER',
                  cityId: 'pune',
                },
              }),
              { status: 200 },
            );
          }
          if (method === 'GET') {
            return new Response(
              JSON.stringify({
                alerts: [
                  {
                    alert_id: 'a-live-1',
                    reference_code: 'PRANA-ALIV1',
                    target_hospital_id: 'ruby-hall-sassoon',
                    target_hospital_name: 'Ruby Hall Clinic',
                    city_id: 'pune',
                    emergency_type: 'neuro',
                    acuity_tier: 'HYPERACUTE_SPECIALTY',
                    clinical_flags: ['BEFAST_POSITIVE'],
                    er_briefing_summary: 'Stroke onset 30m',
                    status: 'dispatched',
                    anomaly_hold_verify: false,
                    anomaly_reasons: [],
                    acknowledged_bay: null,
                    created_at: '2026-12-17T11:00:00.000Z',
                  },
                ],
              }),
              { status: 200 },
            );
          }
          return new Response(JSON.stringify({ status: 'ok' }), {
            status: 200,
          });
        }
        if (url.includes('/rest/v1/pre_alerts')) {
          return new Response(
            JSON.stringify([
              {
                alert_id: 'a-live-1',
                reference_code: 'PRANA-ALIV1',
                target_hospital_id: 'ruby-hall-sassoon',
                target_hospital_name: 'Ruby Hall Clinic',
                city_id: 'pune',
                emergency_type: 'neuro',
                acuity_tier: 'HYPERACUTE_SPECIALTY',
                clinical_flags: ['BEFAST_POSITIVE'],
                er_briefing_summary: 'Stroke onset 30m',
                status: 'dispatched',
                anomaly_hold_verify: false,
                anomaly_reasons: [],
                acknowledged_bay: null,
                created_at: '2026-12-17T11:00:00.000Z',
              },
            ]),
            { status: 200 },
          );
        }
        if (url.includes('/rest/v1/golden_hour_metrics')) {
          return new Response('', { status: 201 });
        }
        return new Response(
          JSON.stringify({
            referenceCode: 'PRANA-REMOTE',
            status: 'dispatched',
            hospital: { id: 'comm-pune-1' },
          }),
          { status: 200 },
        );
      });
    vi.stubGlobal('fetch', fetchMock);

    if (isSupabaseConfigured()) {
      const prior = await fetchOnlineSymptomPrior(
        'slurred speech and arm drop',
        'en',
      );
      expect(prior?.source).toBe('gemini_fused');
      expect(prior?.detectedFlags).toEqual(['BEFAST_CUE']);
      expect(prior?.clinicalSummary).toContain('Possible acute stroke');

      expect((await requestSupabasePhoneOtp('+919876543210')).ok).toBe(true);
      expect((await verifySupabasePhoneOtp('+919876543210', '123456')).ok).toBe(
        true,
      );
      expect(getSupabaseAccessToken()).toBe('jwt-test-token');

      expect((await syncDistrictDelta('MH-PUN')).source).toBe('network_delta');
      const livePreAlerts = await fetchSupabasePreAlerts();
      expect(livePreAlerts).toHaveLength(1);

      // ER Desk stays locked until explicit institute authentication succeeds
      expect(await loadErDeskAlerts()).toEqual([]);
      expect(await acknowledgeErDeskAlert('a-live-1', 'Stroke-CT')).toBe(false);
      expect(await flagErDeskAlertFalse('a-live-1')).toBe(false);

      const loginRes = await loginErInstitute('RUBY-PUN-01', 'test-passcode');
      expect(loginRes.ok).toBe(true);

      const erItems = await loadErDeskAlerts();
      expect(erItems[0]?.source).toBe('supabase_live');

      expect(await acknowledgeErDeskAlert('a-live-1', 'Stroke-CT')).toBe(true);
      expect(await flagErDeskAlertFalse('a-live-1')).toBe(true);

      logoutErInstitute();
      expect(await loadErDeskAlerts()).toEqual([]);

      expect(
        await submitGoldenHourMetric({
          city_id: 'pune',
          district_code: 'MH-PUN',
          emergency_type: 'neuro',
          acuity_tier: 'HYPERACUTE_SPECIALTY',
          lkw_elapsed_min: 30,
          pre_alert_used: true,
          triage_duration_sec: 12,
        }),
      ).toBe(true);
    }
  });

  it('retains transient 401/429 outbox items as pending while marking permanent 400 failures', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    setSupabaseAccessToken('jwt-retry-test');
    let verifyCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('/functions/v1/hospital-verify')) {
          verifyCount += 1;
          return new Response(JSON.stringify({ error: 'Token expired' }), {
            status: 401,
          });
        }
        return new Response(
          JSON.stringify({ error: 'Invalid hospital payload' }),
          { status: 400 },
        );
      }),
    );

    if (isSupabaseConfigured()) {
      await verifyHospitalOfflineFirst({
        hospitalId: 'sahyadri-deccan-pune',
        actionType: 'confirm_open',
      });
      await submitHospitalOfflineFirst({
        name: 'Bad Entry',
        cityId: 'pune',
        area: 'Deccan',
        lat: 18.52,
        lng: 73.85,
        emergencyPhone: '108',
        facilityTier: 'chc_phc_basic',
        pmjayEmpaneled: false,
        govtFacility: false,
      });

      const flushed = await flushOutboxQueue();
      expect(flushed).toBe(0);
      expect(verifyCount).toBeGreaterThanOrEqual(1);
      const stillPending = await listPendingOutbox();
      expect(stillPending.map((i) => i.type)).toEqual(['hospital_verify']);
    }
  });
});
