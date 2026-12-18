import { INDIA_HOSPITALS } from '../data/indiaHospitals';
import type { EmergencyHospital } from '../types/hospital';
import type { MedicalProfile } from '../types/passport';

const DB_NAME = 'prana108_db';
const DB_VERSION = 1;

const STORE_HOSPITALS = 'hospitals';
const STORE_SYNC_META = 'sync_meta';
const STORE_PROFILE = 'medical_profile';
const STORE_OUTBOX = 'outbox_queue';

export interface DistrictSyncMeta {
  districtCode: string;
  lastSyncedAtIso: string;
  hospitalCount: number;
}

export type OutboxItemType =
  'pre_alert' | 'hospital_submit' | 'hospital_verify' | 'golden_hour_metric';

export interface OutboxQueueItem {
  id: string;
  type: OutboxItemType;
  status: 'pending' | 'synced' | 'failed';
  createdAtIso: string;
  retryCount: number;
  payload: Record<string, unknown>;
  lastError?: string;
}

interface InMemoryFallbackState {
  hospitals: Map<string, EmergencyHospital>;
  syncMeta: Map<string, DistrictSyncMeta>;
  profile: MedicalProfile | null;
  outbox: Map<string, OutboxQueueItem>;
}

const memoryFallback: InMemoryFallbackState = {
  hospitals: new Map(INDIA_HOSPITALS.map((h) => [h.id, h])),
  syncMeta: new Map(),
  profile: null,
  outbox: new Map(),
};

function hasIndexedDb(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'indexedDB' in window &&
      window.indexedDB !== null
    );
  } catch {
    return false;
  }
}

export function openPranaDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_HOSPITALS)) {
          const hospitalStore = db.createObjectStore(STORE_HOSPITALS, {
            keyPath: 'id',
          });
          hospitalStore.createIndex('by_district', 'districtCode', {
            unique: false,
          });
          hospitalStore.createIndex('by_city', 'cityId', { unique: false });
          hospitalStore.createIndex('by_state', 'stateCode', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SYNC_META)) {
          db.createObjectStore(STORE_SYNC_META, { keyPath: 'districtCode' });
        }
        if (!db.objectStoreNames.contains(STORE_PROFILE)) {
          db.createObjectStore(STORE_PROFILE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Seeds prana108_db with the bundled Pan-India hospital registry if empty.
 * Safe to invoke on every app start; zero-cost if already seeded.
 */
export async function seedDatabaseIfEmpty(
  seedRecords: readonly EmergencyHospital[] = INDIA_HOSPITALS,
): Promise<number> {
  for (const h of seedRecords) {
    if (!memoryFallback.hospitals.has(h.id)) {
      memoryFallback.hospitals.set(h.id, h);
    }
  }

  const db = await openPranaDb();
  if (!db) {
    return memoryFallback.hospitals.size;
  }

  try {
    const countTx = db.transaction(STORE_HOSPITALS, 'readonly');
    const existingCount = await idbReq(
      countTx.objectStore(STORE_HOSPITALS).count(),
    );
    if (existingCount > 0) {
      db.close();
      return existingCount;
    }

    const writeTx = db.transaction(STORE_HOSPITALS, 'readwrite');
    const store = writeTx.objectStore(STORE_HOSPITALS);
    for (const item of seedRecords) {
      store.put(item);
    }
    await txDone(writeTx);
    db.close();
    return seedRecords.length;
  } catch {
    db.close();
    return memoryFallback.hospitals.size;
  }
}

export interface HospitalQueryFilter {
  districtCode?: string | undefined;
  cityId?: string | undefined;
  stateCode?: string | undefined;
}

/**
 * Queries offline hospitals from IndexedDB, filtered cleanly by districtCode,
 * cityId, or stateCode, falling back silently to memory store on errors.
 */
export async function queryHospitalsFromDb(
  filter: HospitalQueryFilter = {},
): Promise<EmergencyHospital[]> {
  const filterInMemory = (): EmergencyHospital[] => {
    const all = Array.from(memoryFallback.hospitals.values());
    if (filter.districtCode) {
      return all.filter((h) => h.districtCode === filter.districtCode);
    }
    if (filter.cityId) {
      return all.filter((h) => h.cityId === filter.cityId);
    }
    if (filter.stateCode) {
      return all.filter((h) => h.stateCode === filter.stateCode);
    }
    return all;
  };

  const db = await openPranaDb();
  if (!db) {
    return filterInMemory();
  }

  try {
    const tx = db.transaction(STORE_HOSPITALS, 'readonly');
    const store = tx.objectStore(STORE_HOSPITALS);
    let rows: EmergencyHospital[];

    if (filter.districtCode) {
      rows = (await idbReq(
        store.index('by_district').getAll(filter.districtCode),
      )) as EmergencyHospital[];
    } else if (filter.cityId) {
      rows = (await idbReq(
        store.index('by_city').getAll(filter.cityId),
      )) as EmergencyHospital[];
    } else if (filter.stateCode) {
      rows = (await idbReq(
        store.index('by_state').getAll(filter.stateCode),
      )) as EmergencyHospital[];
    } else {
      rows = (await idbReq(store.getAll())) as EmergencyHospital[];
    }

    db.close();
    return rows.length > 0 ? rows : filterInMemory();
  } catch {
    db.close();
    return filterInMemory();
  }
}

/**
 * Applies a district-scoped server delta sync batch atomically into IndexedDB
 * and records the sync cursor timestamp in sync_meta.
 */
export async function upsertHospitalsDelta(
  districtCode: string,
  deltaRecords: readonly EmergencyHospital[],
  syncedAtIso: string,
): Promise<DistrictSyncMeta> {
  for (const item of deltaRecords) {
    memoryFallback.hospitals.set(item.id, item);
  }
  const districtTotal = Array.from(memoryFallback.hospitals.values()).filter(
    (h) => h.districtCode === districtCode,
  ).length;

  const meta: DistrictSyncMeta = {
    districtCode,
    lastSyncedAtIso: syncedAtIso,
    hospitalCount: districtTotal,
  };
  memoryFallback.syncMeta.set(districtCode, meta);

  const db = await openPranaDb();
  if (!db) {
    return meta;
  }

  try {
    const tx = db.transaction([STORE_HOSPITALS, STORE_SYNC_META], 'readwrite');
    const hospitalStore = tx.objectStore(STORE_HOSPITALS);
    for (const item of deltaRecords) {
      hospitalStore.put(item);
    }
    tx.objectStore(STORE_SYNC_META).put(meta);
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
  return meta;
}

export async function getDistrictSyncMeta(
  districtCode: string,
): Promise<DistrictSyncMeta | null> {
  const db = await openPranaDb();
  if (!db) {
    return memoryFallback.syncMeta.get(districtCode) ?? null;
  }

  try {
    const tx = db.transaction(STORE_SYNC_META, 'readonly');
    const row = (await idbReq(
      tx.objectStore(STORE_SYNC_META).get(districtCode),
    )) as DistrictSyncMeta | undefined;
    db.close();
    return row ?? memoryFallback.syncMeta.get(districtCode) ?? null;
  } catch {
    db.close();
    return memoryFallback.syncMeta.get(districtCode) ?? null;
  }
}

export async function saveProfileToDb(profile: MedicalProfile): Promise<void> {
  memoryFallback.profile = profile;
  const db = await openPranaDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_PROFILE, 'readwrite');
    tx.objectStore(STORE_PROFILE).put({ id: 'primary', ...profile });
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
}

export async function loadProfileFromDb(): Promise<MedicalProfile | null> {
  const db = await openPranaDb();
  if (!db) {
    return memoryFallback.profile;
  }

  try {
    const tx = db.transaction(STORE_PROFILE, 'readonly');
    const row = (await idbReq(tx.objectStore(STORE_PROFILE).get('primary'))) as
      (MedicalProfile & { id: string }) | undefined;
    db.close();
    if (!row) return memoryFallback.profile;
    return row;
  } catch {
    db.close();
    return memoryFallback.profile;
  }
}

let outboxSeq = 0;

export async function enqueueOutboxItem(
  type: OutboxItemType,
  payload: Record<string, unknown>,
  nowIso: string = new Date().toISOString(),
): Promise<OutboxQueueItem> {
  outboxSeq += 1;
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : `${outboxSeq}-${Math.random().toString(36).slice(2, 6)}`;
  const item: OutboxQueueItem = {
    id: `${type}-${Date.parse(nowIso) || Date.now()}-${suffix}`,
    type,
    status: 'pending',
    createdAtIso: nowIso,
    retryCount: 0,
    payload,
  };
  memoryFallback.outbox.set(item.id, item);

  const db = await openPranaDb();
  if (!db) return item;

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    tx.objectStore(STORE_OUTBOX).put(item);
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
  return item;
}

export async function listPendingOutbox(): Promise<OutboxQueueItem[]> {
  const fromMemory = () =>
    Array.from(memoryFallback.outbox.values()).filter(
      (item) => item.status === 'pending',
    );

  const db = await openPranaDb();
  if (!db) return fromMemory();

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const all = (await idbReq(
      tx.objectStore(STORE_OUTBOX).getAll(),
    )) as OutboxQueueItem[];
    db.close();
    return all.filter((item) => item.status === 'pending');
  } catch {
    db.close();
    return fromMemory();
  }
}

export async function markOutboxStatus(
  id: string,
  status: OutboxQueueItem['status'],
  lastError?: string,
): Promise<void> {
  const existingMem = memoryFallback.outbox.get(id);
  if (existingMem) {
    memoryFallback.outbox.set(id, {
      ...existingMem,
      status,
      retryCount:
        status === 'failed'
          ? existingMem.retryCount + 1
          : existingMem.retryCount,
      ...(lastError ? { lastError } : {}),
    });
  }

  const db = await openPranaDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    const existing = (await idbReq(store.get(id))) as
      OutboxQueueItem | undefined;
    if (existing) {
      store.put({
        ...existing,
        status,
        retryCount:
          status === 'failed' ? existing.retryCount + 1 : existing.retryCount,
        ...(lastError ? { lastError } : {}),
      });
    }
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
}

export async function cancelOutboxPreAlert(alertId: string): Promise<boolean> {
  const removedIds: string[] = [];
  for (const [id, item] of memoryFallback.outbox.entries()) {
    if (
      item.type === 'pre_alert' &&
      (id === alertId || String(item.payload.alertId ?? '') === alertId)
    ) {
      removedIds.push(id);
    }
  }
  for (const id of removedIds) {
    memoryFallback.outbox.delete(id);
  }

  const db = await openPranaDb();
  if (!db) return removedIds.length > 0;

  let removed = removedIds.length > 0;
  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    const all = (await idbReq(store.getAll())) as OutboxQueueItem[];
    for (const item of all) {
      if (
        item.type === 'pre_alert' &&
        (item.id === alertId || String(item.payload.alertId ?? '') === alertId)
      ) {
        store.delete(item.id);
        removed = true;
      }
    }
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
  return removed;
}

/** Complete DPDP 1-tap wipe across all user/custom stores & re-seed bundled registry. */
export async function clearPranaIndexedDb(): Promise<void> {
  memoryFallback.hospitals.clear();
  for (const h of INDIA_HOSPITALS) {
    memoryFallback.hospitals.set(h.id, h);
  }
  memoryFallback.syncMeta.clear();
  memoryFallback.profile = null;
  memoryFallback.outbox.clear();

  const db = await openPranaDb();
  if (!db) return;

  try {
    const tx = db.transaction(
      [STORE_HOSPITALS, STORE_SYNC_META, STORE_PROFILE, STORE_OUTBOX],
      'readwrite',
    );
    const hospitalStore = tx.objectStore(STORE_HOSPITALS);
    hospitalStore.clear();
    for (const h of INDIA_HOSPITALS) {
      hospitalStore.put(h);
    }
    tx.objectStore(STORE_SYNC_META).clear();
    tx.objectStore(STORE_PROFILE).clear();
    tx.objectStore(STORE_OUTBOX).clear();
    await txDone(tx);
    db.close();
  } catch {
    db.close();
  }
}
