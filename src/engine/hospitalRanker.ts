import { MAX_HOSPITAL_SEARCH_RADIUS_KM } from '../constants/app';
import type { StrokeHospital, StrokePassport } from '../types/stroke';
import {
  buildSafeMapsUrl,
  buildSafeSmsUrl,
  buildSafeTelUri,
  buildSafeWhatsAppUrl,
} from '../utils/passport';

export interface RankedHospital extends StrokeHospital {
  distanceKm: number | null;
  mapsDirectionsUrl: string;
  telUri: string;
  isSelectedAreaMatch: boolean;
}

export type LocationInput =
  | { mode: 'gps'; lat: number; lng: number }
  | {
      mode: 'city';
      cityId: string;
      lat: number;
      lng: number;
      label?: string;
    }
  | { mode: 'area'; area: string }
  | { mode: 'none' };

export interface RankHospitalsOptions {
  /** Maximum straight-line distance for coordinate-based results. */
  maxRadiusKm?: number;
  /**
   * Previously rendered hospital ids. When supplied, results keep this order
   * while distance labels update, preventing cards from moving under a finger.
   */
  stableOrder?: readonly string[];
}

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function tierRank(tier: StrokeHospital['strokeTier']): number {
  return tier === 'comprehensive' ? 0 : 1;
}

function compareByDistance(a: RankedHospital, b: RankedHospital): number {
  const distA = a.distanceKm ?? Number.POSITIVE_INFINITY;
  const distB = b.distanceKm ?? Number.POSITIVE_INFINITY;
  if (distA !== distB) {
    return distA - distB;
  }
  return tierRank(a.strokeTier) - tierRank(b.strokeTier);
}

export function calculateHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const rawKm = EARTH_RADIUS_KM * c;
  return Math.round(rawKm * 10) / 10;
}

export function buildMapsDirectionsUrl(lat: number, lng: number): string {
  return buildSafeMapsUrl(lat, lng);
}

export function rankHospitals(
  hospitals: readonly StrokeHospital[],
  location: LocationInput,
  options: RankHospitalsOptions = {},
): RankedHospital[] {
  const radiusKm = options.maxRadiusKm ?? MAX_HOSPITAL_SEARCH_RADIUS_KM;
  const hasCoordinates = location.mode === 'gps' || location.mode === 'city';

  const enriched: RankedHospital[] = hospitals.map((hospital) => {
    const distanceKm = hasCoordinates
      ? calculateHaversineKm(
          location.lat,
          location.lng,
          hospital.lat,
          hospital.lng,
        )
      : null;
    const isSelectedAreaMatch =
      location.mode === 'area'
        ? hospital.area === location.area ||
          (hospital.areas?.some((a) => a.key === location.area) ?? false)
        : false;

    return {
      ...hospital,
      distanceKm,
      mapsDirectionsUrl: buildMapsDirectionsUrl(hospital.lat, hospital.lng),
      telUri: buildSafeTelUri(hospital.emergencyPhone),
      isSelectedAreaMatch,
    };
  });

  let ranked: RankedHospital[];

  if (hasCoordinates) {
    ranked = enriched
      .filter(
        (hospital) =>
          hospital.distanceKm !== null && hospital.distanceKm <= radiusKm,
      )
      .sort(compareByDistance);
  } else if (location.mode === 'area') {
    ranked = enriched.sort((a, b) => {
      if (a.isSelectedAreaMatch !== b.isSelectedAreaMatch) {
        return a.isSelectedAreaMatch ? -1 : 1;
      }
      return tierRank(a.strokeTier) - tierRank(b.strokeTier);
    });
  } else {
    ranked = enriched.sort(
      (a, b) => tierRank(a.strokeTier) - tierRank(b.strokeTier),
    );
  }

  const stableOrder = options.stableOrder;
  if (stableOrder && stableOrder.length > 0) {
    const orderById = new Map(
      stableOrder.map((id, index) => [id, index] as const),
    );
    ranked.sort((a, b) => {
      const aIndex = orderById.get(a.id);
      const bIndex = orderById.get(b.id);
      if (aIndex === undefined && bIndex === undefined) {
        return 0;
      }
      return (
        (aIndex ?? Number.MAX_SAFE_INTEGER) -
        (bIndex ?? Number.MAX_SAFE_INTEGER)
      );
    });
  }

  return ranked;
}

export function buildPassportShareText(
  passport: StrokePassport,
  nearestHospital?: RankedHospital,
): string {
  const positiveText =
    passport.positiveSigns.length > 0
      ? passport.positiveSigns.join(', ')
      : 'none';
  const unsureText =
    passport.unsureSigns.length > 0 ? passport.unsureSigns.join(', ') : 'none';

  const lines = [
    'BE-FAST STROKE EMERGENCY PASSPORT',
    `Positive signs: ${positiveText}`,
    `Unsure signs: ${unsureText}`,
    `Last known well: ${passport.lastKnownWell || 'unknown'}`,
    `Blood thinners: ${passport.onBloodThinners}`,
    `Patient age: ${passport.patientAge || 'unknown'}`,
    `Emergency contact: ${passport.emergencyContactPhone || 'not provided'}`,
    `Recorded at: ${passport.createdAtIso}`,
  ];

  if (nearestHospital) {
    const distPart =
      nearestHospital.distanceKm !== null
        ? ` (${nearestHospital.distanceKm} km)`
        : '';
    lines.push(
      `Nearest stroke hospital: ${nearestHospital.name}${distPart} | ER: ${nearestHospital.emergencyPhone}`,
      `Directions: ${nearestHospital.mapsDirectionsUrl}`,
    );
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(text: string): string {
  return buildSafeWhatsAppUrl(text);
}

export function buildSmsShareUrl(text: string, phone?: string): string {
  return buildSafeSmsUrl(text, phone);
}
