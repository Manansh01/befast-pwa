// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS_MS } from '../../constants/app';
import { clearPranaIndexedDb, listPendingOutbox } from '../../db/pranaDb';
import {
  getSupabaseAccessToken,
  invokeSupabaseFunction,
  isSupabaseConfigured,
  requestSupabasePhoneOtp,
  setSupabaseAccessToken,
  submitGoldenHourMetric,
  verifySupabasePhoneOtp,
} from '../supabaseClient';
import {
  dispatchPreAlertOfflineFirst,
  flushOutboxQueue,
  initializeOfflineHospitals,
  retractPreAlertOfflineFirst,
  submitHospitalOfflineFirst,
  syncDistrictDelta,
  verifyHospitalOfflineFirst,
} from '../syncEngine';
import { fetchOnlineSymptomPrior } from '../triageAssistClient';

describe('Offline-First Backend & Security Contracts (Invariants I2, I3, I4)', () => {
  beforeEach(async () => {
    setSupabaseAccessToken(null);
    await clearPranaIndexedDb();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('enforces <= 2.5s hard network timeout and zero pre-configured client secrets', () => {
    expect(TIMINGS_MS.networkTimeoutMs).toBeLessThanOrEqual(2500);
    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseAccessToken()).toBeNull();
  });

  it('degrades Supabase Auth OTP, Edge Functions, and metrics cleanly offline/unconfigured', async () => {
    const fnRes = await invokeSupabaseFunction('pre-alert', {
      method: 'POST',
      body: { test: true },
    });
    expect(fnRes.data).toBeNull();
    expect(fnRes.error).toBe('SUPABASE_NOT_CONFIGURED');

    const otpReq = await requestSupabasePhoneOtp('+919876543210');
    expect(otpReq.ok).toBe(false);
    expect(otpReq.error).toBe('SUPABASE_NOT_CONFIGURED');

    const otpVer = await verifySupabasePhoneOtp('+919876543210', '108108');
    expect(otpVer.ok).toBe(false);
    expect(otpVer.error).toBe('SUPABASE_NOT_CONFIGURED');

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
    expect(await flushOutboxQueue()).toBe(0);
  });
});
