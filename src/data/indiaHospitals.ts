import rawIndiaHospitals from './indiaHospitals.json';
import type { EmergencyHospital } from '../types/hospital';

/**
 * Offline-bundled Pan-India emergency hospital registry covering all 307 cities
 * and 287 districts across India's 36 states & UTs, preserving the 10 Pune baseline centers.
 */
export const INDIA_HOSPITALS: readonly EmergencyHospital[] =
  rawIndiaHospitals as EmergencyHospital[];

export function getIndiaHospitalsByDistrict(
  districtCode: string,
): EmergencyHospital[] {
  return INDIA_HOSPITALS.filter((h) => h.districtCode === districtCode);
}

export function getIndiaHospitalsByCity(cityId: string): EmergencyHospital[] {
  return INDIA_HOSPITALS.filter((h) => h.cityId === cityId);
}
