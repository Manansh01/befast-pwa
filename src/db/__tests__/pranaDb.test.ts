// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { PUNE_HOSPITALS } from '../../data/hospitals';
import {
  getIndiaHospitalsByCity,
  getIndiaHospitalsByDistrict,
  INDIA_HOSPITALS,
} from '../../data/indiaHospitals';
import { ALL_CITIES, LOCATIONS } from '../../data/locations';
import { DEFAULT_MEDICAL_PROFILE } from '../../utils/medicalProfile';
import {
  clearPranaIndexedDb,
  enqueueOutboxItem,
  getDistrictSyncMeta,
  listPendingOutbox,
  loadProfileFromDb,
  markOutboxStatus,
  queryHospitalsFromDb,
  saveProfileToDb,
  seedDatabaseIfEmpty,
  upsertHospitalsDelta,
} from '../pranaDb';
import type { EmergencyHospital } from '../../types/hospital';

describe('Pan-India Hospital Registry (INDIA_HOSPITALS)', () => {
  it('covers all 307 cities and 287 districts across India while preserving Pune baseline', () => {
    const districtCodes = LOCATIONS.states.flatMap((state) =>
      state.districts.map((district) => district.code),
    );
    expect(ALL_CITIES).toHaveLength(307);
    expect(districtCodes).toHaveLength(287);
    expect(INDIA_HOSPITALS.length).toBeGreaterThanOrEqual(332);

    const coveredCityIds = new Set(INDIA_HOSPITALS.map((h) => h.cityId));
    for (const city of ALL_CITIES) {
      expect(coveredCityIds.has(city.id)).toBe(true);
    }

    const coveredDistricts = new Set(
      INDIA_HOSPITALS.map((h) => h.districtCode),
    );
    for (const districtCode of districtCodes) {
      expect(coveredDistricts.has(districtCode)).toBe(true);
    }

    const indiaIds = new Set(INDIA_HOSPITALS.map((h) => h.id));
    for (const puneHospital of PUNE_HOSPITALS) {
      expect(indiaIds.has(puneHospital.id)).toBe(true);
    }
  });

  it('keeps non-Pune directory anchor hospitals honest without fabricated desk numbers', () => {
    const puneIds = new Set(PUNE_HOSPITALS.map((h) => h.id));
    const externalAnchors = INDIA_HOSPITALS.filter((h) => !puneIds.has(h.id));
    expect(externalAnchors.length).toBeGreaterThan(300);

    for (const h of externalAnchors) {
      expect(h.emergencyPhone).toBe('108');
      expect(h.verified).toBe(false);
      expect(h.verificationState).toBe('unverified');
      expect(h.lat).toBeGreaterThanOrEqual(6);
      expect(h.lat).toBeLessThanOrEqual(38);
      expect(h.lng).toBeGreaterThanOrEqual(68);
      expect(h.lng).toBeLessThanOrEqual(98);
      expect(h.districtCode).toBeTruthy();
      expect(h.stateCode).toBeTruthy();
      expect(h.cityId).toBeTruthy();
      expect(h.capabilityTags?.length).toBeGreaterThan(0);
    }
  });

  it('supports synchronous helper queries by cityId and districtCode', () => {
    expect(getIndiaHospitalsByCity('pune').length).toBeGreaterThanOrEqual(10);
    expect(getIndiaHospitalsByDistrict('MH-PUN').length).toBeGreaterThanOrEqual(
      10,
    );
  });
});

describe('pranaDb offline store & delta sync operations', () => {
  beforeEach(async () => {
    await clearPranaIndexedDb();
  });

  it('seeds Pan-India hospitals and filters cleanly by district, city, and state', async () => {
    const seededCount = await seedDatabaseIfEmpty(INDIA_HOSPITALS);
    expect(seededCount).toBeGreaterThanOrEqual(332);

    const allRows = await queryHospitalsFromDb();
    expect(allRows.length).toBeGreaterThanOrEqual(332);

    const puneRows = await queryHospitalsFromDb({ cityId: 'pune' });
    expect(puneRows.length).toBeGreaterThanOrEqual(10);
    expect(puneRows.every((r) => r.cityId === 'pune')).toBe(true);

    const districtRows = await queryHospitalsFromDb({ districtCode: 'MH-PUN' });
    expect(districtRows.length).toBeGreaterThanOrEqual(10);
    expect(districtRows.every((r) => r.districtCode === 'MH-PUN')).toBe(true);

    const mhRows = await queryHospitalsFromDb({ stateCode: 'MH' });
    expect(mhRows.length).toBeGreaterThan(10);
    expect(mhRows.every((r) => r.stateCode === 'MH')).toBe(true);
  });

  it('applies district-scoped server deltas atomically and records sync_meta', async () => {
    await seedDatabaseIfEmpty(INDIA_HOSPITALS);
    const syncedAt = '2026-12-17T10:00:00.000Z';
    const deltaHospital: EmergencyHospital = {
      id: 'delta-pune-er-1',
      name: 'Delta Verified Neuro Center Pune',
      area: 'Shivajinagar',
      cityId: 'pune',
      districtCode: 'MH-PUN',
      stateCode: 'MH',
      lat: 18.5308,
      lng: 73.8475,
      emergencyPhone: '+912025551108',
      strokeTier: 'comprehensive',
      facilityTier: 'tertiary_comprehensive',
      capabilities: '24x7 Thrombolysis, 24x7 Thrombectomy, Stroke ICU',
      capabilityTags: ['stroke_center', 'thrombectomy_24x7'],
      verificationState: 'er_verified',
      hvTrustScore: 95,
      verified: true,
      dataSource: 'er_admin',
    };

    const meta = await upsertHospitalsDelta(
      'MH-PUN',
      [deltaHospital],
      syncedAt,
    );
    expect(meta.districtCode).toBe('MH-PUN');
    expect(meta.lastSyncedAtIso).toBe(syncedAt);
    expect(meta.hospitalCount).toBeGreaterThanOrEqual(11);

    const readMeta = await getDistrictSyncMeta('MH-PUN');
    expect(readMeta?.lastSyncedAtIso).toBe(syncedAt);

    const puneRows = await queryHospitalsFromDb({ districtCode: 'MH-PUN' });
    expect(puneRows.some((h) => h.id === 'delta-pune-er-1')).toBe(true);
  });

  it('persists and wipes medical profile and outbox items per DPDP controls', async () => {
    const profile = {
      ...DEFAULT_MEDICAL_PROFILE,
      fullName: 'Aarav Kulkarni',
      bloodGroup: 'O+' as const,
      updatedAtIso: '2026-12-17T10:05:00.000Z',
    };
    await saveProfileToDb(profile);
    const loaded = await loadProfileFromDb();
    expect(loaded?.fullName).toBe('Aarav Kulkarni');
    expect(loaded?.bloodGroup).toBe('O+');

    const queued = await enqueueOutboxItem(
      'pre_alert',
      { alertId: 'a-101', cityId: 'pune' },
      '2026-12-17T10:06:00.000Z',
    );
    expect(queued.status).toBe('pending');
    expect((await listPendingOutbox()).some((i) => i.id === queued.id)).toBe(
      true,
    );

    await markOutboxStatus(queued.id, 'synced');
    expect((await listPendingOutbox()).some((i) => i.id === queued.id)).toBe(
      false,
    );

    await clearPranaIndexedDb();
    expect(await loadProfileFromDb()).toBeNull();
    expect(await listPendingOutbox()).toHaveLength(0);
    // Invariant I4: core hospital directory survives DPDP wipe for immediate offline care
    expect(
      (await queryHospitalsFromDb({ cityId: 'pune' })).length,
    ).toBeGreaterThanOrEqual(10);
  });

  it('exercises IndexedDB upgrade, transactions, indexes, delta upserts, outbox & clear paths when window.indexedDB exists', async () => {
    const stores = new Map<string, Map<string, unknown>>();
    const makeStoreWrapper = (storeName: string) => {
      if (!stores.has(storeName)) stores.set(storeName, new Map());
      const map = stores.get(storeName)!;
      const makeReq = <T>(result: T): IDBRequest<T> => {
        const req = { result } as unknown as IDBRequest<T>;
        queueMicrotask(() => {
          (req.onsuccess as ((ev: Event) => void) | null)?.(
            new Event('success'),
          );
        });
        return req;
      };
      return {
        put: (val: Record<string, unknown>) => {
          const key = String(val.id ?? val.districtCode ?? 'primary');
          map.set(key, val);
        },
        get: (key: string) => makeReq(map.get(key)),
        getAll: () => makeReq(Array.from(map.values())),
        count: () => makeReq(map.size),
        clear: () => {
          map.clear();
        },
        createIndex: () => ({}),
        index: (idxName: string) => ({
          getAll: (filterVal: string) => {
            const field =
              idxName === 'by_district'
                ? 'districtCode'
                : idxName === 'by_city'
                  ? 'cityId'
                  : 'stateCode';
            const filtered = Array.from(map.values()).filter(
              (r) => (r as Record<string, unknown>)[field] === filterVal,
            );
            return makeReq(filtered);
          },
        }),
      };
    };

    const fakeDb = {
      objectStoreNames: {
        contains: (name: string) => stores.has(name),
      },
      createObjectStore: (name: string) => makeStoreWrapper(name),
      transaction: (_names: string | string[]) => {
        const tx = {} as IDBTransaction;
        Object.defineProperty(tx, 'objectStore', {
          value: (name: string) => makeStoreWrapper(name),
        });
        setTimeout(() => {
          (tx.oncomplete as ((ev: Event) => void) | null)?.(
            new Event('complete'),
          );
        }, 0);
        return tx;
      },
      close: () => {},
    };

    Object.defineProperty(window, 'indexedDB', {
      configurable: true,
      value: {
        open: () => {
          const req = { result: fakeDb } as unknown as IDBOpenDBRequest;
          queueMicrotask(() => {
            (req.onupgradeneeded as ((ev: Event) => void) | null)?.(
              new Event('upgradeneeded'),
            );
            (req.onsuccess as ((ev: Event) => void) | null)?.(
              new Event('success'),
            );
          });
          return req;
        },
      },
    });

    try {
      const count = await seedDatabaseIfEmpty(INDIA_HOSPITALS);
      expect(count).toBeGreaterThanOrEqual(332);
      // Second seed short-circuits on existing count
      expect(await seedDatabaseIfEmpty(INDIA_HOSPITALS)).toBe(count);

      expect(
        (await queryHospitalsFromDb({ districtCode: 'MH-PUN' })).length,
      ).toBeGreaterThanOrEqual(10);
      expect(
        (await queryHospitalsFromDb({ cityId: 'pune' })).length,
      ).toBeGreaterThanOrEqual(10);
      expect(
        (await queryHospitalsFromDb({ stateCode: 'MH' })).length,
      ).toBeGreaterThan(10);

      await upsertHospitalsDelta(
        'MH-PUN',
        [
          {
            id: 'idb-test-1',
            name: 'IDB Hospital',
            area: 'Shivajinagar',
            cityId: 'pune',
            districtCode: 'MH-PUN',
            stateCode: 'MH',
            lat: 18.53,
            lng: 73.84,
            emergencyPhone: '108',
            strokeTier: 'primary',
            capabilities: 'CT',
            verified: false,
          },
        ],
        '2026-12-17T12:00:00.000Z',
      );
      expect((await getDistrictSyncMeta('MH-PUN'))?.lastSyncedAtIso).toBe(
        '2026-12-17T12:00:00.000Z',
      );

      await saveProfileToDb({
        ...DEFAULT_MEDICAL_PROFILE,
        fullName: 'IDB Test User',
      });
      expect((await loadProfileFromDb())?.fullName).toBe('IDB Test User');

      const item = await enqueueOutboxItem('hospital_verify', {
        hospitalId: 'idb-test-1',
      });
      expect((await listPendingOutbox()).some((o) => o.id === item.id)).toBe(
        true,
      );
      await markOutboxStatus(item.id, 'failed', 'ERR');
      expect(await listPendingOutbox()).toHaveLength(0);

      await clearPranaIndexedDb();
      const postWipePune = await queryHospitalsFromDb({ cityId: 'pune' });
      expect(postWipePune.some((h) => h.id === 'idb-test-1')).toBe(false);
      expect(postWipePune.length).toBeGreaterThanOrEqual(10);
    } finally {
      Object.defineProperty(window, 'indexedDB', {
        configurable: true,
        value: undefined,
      });
    }
  });
});
