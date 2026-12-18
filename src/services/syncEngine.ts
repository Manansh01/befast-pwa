import { INDIA_HOSPITALS } from '../data/indiaHospitals';
import {
  cancelOutboxPreAlert,
  enqueueOutboxItem,
  getDistrictSyncMeta,
  listPendingOutbox,
  markOutboxStatus,
  queryHospitalsFromDb,
  seedDatabaseIfEmpty,
  upsertHospitalsDelta,
} from '../db/pranaDb';
import type {
  EmergencyHospital,
  HospitalSubmissionPayload,
  HospitalVerificationReport,
} from '../types/hospital';
import type { PreAlertPayload, PreAlertRecord } from '../types/prealert';
import {
  getSupabaseAccessToken,
  invokeSupabaseFunction,
  isSupabaseConfigured,
  type SupabasePreAlertRow,
} from './supabaseClient';

interface HospitalsSyncResponse {
  districtCode: string;
  cursorIso: string;
  hospitals: EmergencyHospital[];
}

export async function initializeOfflineHospitals(): Promise<
  EmergencyHospital[]
> {
  await seedDatabaseIfEmpty(INDIA_HOSPITALS);
  return queryHospitalsFromDb();
}

export async function syncDistrictDelta(
  districtCode: string,
): Promise<{ syncedCount: number; source: 'network_delta' | 'offline_idb' }> {
  if (!districtCode || !isSupabaseConfigured()) {
    return { syncedCount: 0, source: 'offline_idb' };
  }

  const meta = await getDistrictSyncMeta(districtCode);
  const query: Record<string, string> = { district_code: districtCode };
  if (meta?.lastSyncedAtIso) {
    query.since = meta.lastSyncedAtIso;
  }

  const res = await invokeSupabaseFunction<HospitalsSyncResponse>(
    'hospitals-sync',
    { method: 'GET', query },
  );

  if (res.data && Array.isArray(res.data.hospitals)) {
    await upsertHospitalsDelta(
      districtCode,
      res.data.hospitals,
      res.data.cursorIso || new Date().toISOString(),
    );
    return {
      syncedCount: res.data.hospitals.length,
      source: 'network_delta',
    };
  }

  return { syncedCount: 0, source: 'offline_idb' };
}

export async function dispatchPreAlertOfflineFirst(
  payload: PreAlertPayload,
  isOtpVerified: boolean,
): Promise<PreAlertRecord> {
  const ref = `PRANA-${payload.alertId.slice(0, 6).toUpperCase()}`;

  if (payload.isTrainingDemo) {
    return {
      ...payload,
      referenceCode: ref,
      status: 'demo_simulated',
    };
  }

  if (isSupabaseConfigured() && isOtpVerified && getSupabaseAccessToken()) {
    const res = await invokeSupabaseFunction<{
      referenceCode: string;
      status: PreAlertRecord['status'];
      anomalyHoldVerify?: boolean;
    }>('pre-alert', {
      method: 'POST',
      body: payload as unknown as Record<string, unknown>,
    });

    if (res.data) {
      return {
        ...payload,
        referenceCode: res.data.referenceCode || ref,
        status: res.data.status,
        ...(res.data.anomalyHoldVerify ? { anomalyHoldVerify: true } : {}),
      };
    }
  }

  // Offline / unconfigured / slow fallback -> queue reliably in IndexedDB outbox
  await enqueueOutboxItem(
    'pre_alert',
    payload as unknown as Record<string, unknown>,
    payload.createdAtIso,
  );
  return {
    ...payload,
    referenceCode: ref,
    status: 'queued_offline',
  };
}

export async function retractPreAlertOfflineFirst(
  alertId: string,
): Promise<boolean> {
  await cancelOutboxPreAlert(alertId);
  if (isSupabaseConfigured() && getSupabaseAccessToken()) {
    const res = await invokeSupabaseFunction('pre-alert', {
      method: 'PATCH',
      body: { alertId, action: 'retract' },
    });
    return res.error === null;
  }
  return true;
}

export async function submitHospitalOfflineFirst(
  payload: HospitalSubmissionPayload & {
    districtCode?: string;
    stateCode?: string;
  },
): Promise<{ status: 'submitted' | 'queued_offline'; hospitalId?: string }> {
  if (isSupabaseConfigured() && getSupabaseAccessToken()) {
    const res = await invokeSupabaseFunction<{ hospital: { id: string } }>(
      'hospital-submit',
      {
        method: 'POST',
        body: payload as unknown as Record<string, unknown>,
      },
    );
    if (res.data?.hospital?.id) {
      return { status: 'submitted', hospitalId: res.data.hospital.id };
    }
  }

  await enqueueOutboxItem(
    'hospital_submit',
    payload as unknown as Record<string, unknown>,
  );
  return { status: 'queued_offline' };
}

export async function verifyHospitalOfflineFirst(
  report: HospitalVerificationReport & {
    reporterLat?: number;
    reporterLng?: number;
  },
): Promise<{ status: 'submitted' | 'queued_offline' }> {
  if (isSupabaseConfigured() && getSupabaseAccessToken()) {
    const res = await invokeSupabaseFunction('hospital-verify', {
      method: 'POST',
      body: report as unknown as Record<string, unknown>,
    });
    if (res.error === null) {
      return { status: 'submitted' };
    }
  }

  await enqueueOutboxItem(
    'hospital_verify',
    report as unknown as Record<string, unknown>,
  );
  return { status: 'queued_offline' };
}

/** Replays pending offline outbox items once online + OTP session exists. */
export async function flushOutboxQueue(): Promise<number> {
  if (!isSupabaseConfigured() || !getSupabaseAccessToken()) {
    return 0;
  }
  const pending = await listPendingOutbox();
  let flushed = 0;

  for (const item of pending) {
    const fnName =
      item.type === 'pre_alert'
        ? 'pre-alert'
        : item.type === 'hospital_submit'
          ? 'hospital-submit'
          : item.type === 'hospital_verify'
            ? 'hospital-verify'
            : null;
    if (!fnName) continue;

    const res = await invokeSupabaseFunction(fnName, {
      method: 'POST',
      body: item.payload,
    });
    if (res.error === null) {
      await markOutboxStatus(item.id, 'synced');
      flushed += 1;
    } else if (
      res.status >= 400 &&
      res.status < 500 &&
      res.status !== 401 &&
      res.status !== 408 &&
      res.status !== 429
    ) {
      await markOutboxStatus(item.id, 'failed', res.error);
    }
  }
  return flushed;
}

export interface ErInstituteSession {
  instituteId: string;
  hospitalId: string | null;
  instituteName: string;
  cityId: string;
  token: string;
}

let inMemoryErSession: ErInstituteSession | null = null;

export function getErInstituteSession(): ErInstituteSession | null {
  return inMemoryErSession;
}

export function logoutErInstitute(): void {
  inMemoryErSession = null;
}

export async function loginErInstitute(
  instituteId: string,
  passcode: string,
): Promise<{
  ok: boolean;
  session: ErInstituteSession | null;
  error: string | null;
}> {
  const id = instituteId.trim();
  if (!id || !passcode) {
    return {
      ok: false,
      session: null,
      error: 'Institute Login ID and passcode are required',
    };
  }
  const res = await invokeSupabaseFunction<{
    token?: string;
    institute?: {
      instituteId: string;
      hospitalId: string | null;
      instituteName: string;
      cityId: string;
    };
  }>('er-desk', {
    method: 'POST',
    body: { instituteId: id, passcode },
    timeoutMs: 5000,
  });

  if (res.error || !res.data?.token || !res.data?.institute) {
    return {
      ok: false,
      session: null,
      error: res.error ?? 'Invalid Institute ID or passcode',
    };
  }

  inMemoryErSession = {
    ...res.data.institute,
    token: res.data.token,
  };
  return { ok: true, session: inMemoryErSession, error: null };
}

export interface ErDeskAlertItem {
  alertId: string;
  referenceCode: string;
  emergencyType: 'neuro' | 'cardiac' | 'airway' | 'trauma';
  acuityTier: string;
  cityId: string;
  targetHospitalName: string;
  clinicalFlags: string[];
  erBriefingSummary: string;
  status: string;
  anomalyHoldVerify: boolean;
  anomalyReasons: string[];
  acknowledgedBay?: string;
  createdAtIso: string;
  source: 'supabase_live' | 'local_outbox';
}

function mapSupabaseRowToErDesk(row: SupabasePreAlertRow): ErDeskAlertItem {
  return {
    alertId: row.alert_id,
    referenceCode: row.reference_code,
    emergencyType: row.emergency_type,
    acuityTier: row.acuity_tier,
    cityId: row.city_id,
    targetHospitalName: row.target_hospital_name ?? '108 Dispatch ER',
    clinicalFlags: row.clinical_flags ?? [],
    erBriefingSummary: row.er_briefing_summary,
    status: row.status,
    anomalyHoldVerify: row.anomaly_hold_verify,
    anomalyReasons: row.anomaly_reasons ?? [],
    ...(row.acknowledged_bay ? { acknowledgedBay: row.acknowledged_bay } : {}),
    createdAtIso: row.created_at,
    source: 'supabase_live',
  };
}

export async function loadErDeskAlerts(): Promise<ErDeskAlertItem[]> {
  if (!inMemoryErSession) {
    return [];
  }

  const res = await invokeSupabaseFunction<{
    alerts?: SupabasePreAlertRow[];
  }>('er-desk', {
    method: 'GET',
    headers: { 'x-er-token': inMemoryErSession.token },
    timeoutMs: 5000,
  });

  if (res.status === 401) {
    inMemoryErSession = null;
    return [];
  }

  const remoteAlerts = Array.isArray(res.data?.alerts)
    ? res.data.alerts.map(mapSupabaseRowToErDesk)
    : [];

  const session = inMemoryErSession;
  const outbox = await listPendingOutbox();
  const seenIds = new Set(remoteAlerts.map((a) => a.alertId));
  const localQueued: ErDeskAlertItem[] = outbox
    .filter((item) => item.type === 'pre_alert')
    .map((item) => {
      const p = item.payload;
      const alertId = String(p.alertId ?? item.id);
      return {
        alertId,
        referenceCode: `PRANA-${alertId.slice(0, 6).toUpperCase()}`,
        emergencyType:
          (p.emergencyType as ErDeskAlertItem['emergencyType']) ?? 'neuro',
        acuityTier: String(p.acuityTier ?? 'HYPERACUTE_SPECIALTY'),
        cityId: String(p.cityId ?? 'pune'),
        targetHospitalName: String(
          p.targetHospitalName ?? 'Nearest Receiving ER',
        ),
        clinicalFlags: Array.isArray(p.clinicalFlags)
          ? p.clinicalFlags.map(String)
          : [],
        erBriefingSummary: String(p.erBriefingSummary ?? ''),
        status: 'queued_offline',
        anomalyHoldVerify: false,
        anomalyReasons: [],
        createdAtIso: item.createdAtIso,
        source: 'local_outbox' as const,
      };
    })
    .filter((item) => {
      if (seenIds.has(item.alertId)) return false;
      if (session.cityId && session.cityId !== 'all') {
        return item.cityId === session.cityId;
      }
      return true;
    });

  return [...localQueued, ...remoteAlerts];
}

export async function acknowledgeErDeskAlert(
  alertId: string,
  bay: string,
): Promise<boolean> {
  if (!inMemoryErSession) {
    return false;
  }
  const res = await invokeSupabaseFunction('er-desk', {
    method: 'PATCH',
    headers: { 'x-er-token': inMemoryErSession.token },
    body: { alertId, action: 'acknowledge', bay },
    timeoutMs: 5000,
  });
  if (res.status === 401) {
    inMemoryErSession = null;
  }
  return res.error === null;
}

export async function flagErDeskAlertFalse(alertId: string): Promise<boolean> {
  if (!inMemoryErSession) {
    return false;
  }
  const res = await invokeSupabaseFunction('er-desk', {
    method: 'PATCH',
    headers: { 'x-er-token': inMemoryErSession.token },
    body: {
      alertId,
      action: 'flag_false',
      erFeedbackOutcome: 'MALICIOUS_FALSE_ALARM',
    },
    timeoutMs: 5000,
  });
  if (res.status === 401) {
    inMemoryErSession = null;
  }
  return res.error === null;
}
