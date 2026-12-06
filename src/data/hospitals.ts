import rawHospitals from './hospitals.json';
import type { HospitalArea, Language, StrokeHospital } from '../types/stroke';

const LOCALE_COLLATE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

/** Static offline-bundled Pune stroke hospital catalog (immutable IDs/coords/phones). */
export const PUNE_HOSPITALS: StrokeHospital[] =
  rawHospitals as StrokeHospital[];

interface LocalizedAreaOption {
  key: string;
  label: string;
}

function pickLocalizedText(
  en: string,
  hi: string | undefined,
  mr: string | undefined,
  language: Language,
): string {
  if (language === 'hi') {
    const trimmed = hi?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : en;
  }
  if (language === 'mr') {
    const trimmed = mr?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : en;
  }
  return en;
}

function collectUniqueAreas(
  hospitals: readonly StrokeHospital[],
): HospitalArea[] {
  const byKey = new Map<string, HospitalArea>();
  for (const hospital of hospitals) {
    for (const areaObj of hospital.areas ?? []) {
      if (!byKey.has(areaObj.key)) {
        byKey.set(areaObj.key, areaObj);
      }
    }
  }
  return Array.from(byKey.values());
}

/** Sorted canonical Pune area keys for offline dropdown filtering. */
export const PUNE_AREAS: string[] = collectUniqueAreas(PUNE_HOSPITALS)
  .map((area) => area.key)
  .sort((a, b) => a.localeCompare(b));

/** Returns localized Pune area options sorted according to active locale rules. */
export function getLocalizedAreaOptions(
  language: Language,
  hospitals: readonly StrokeHospital[] = PUNE_HOSPITALS,
): LocalizedAreaOption[] {
  const locale = LOCALE_COLLATE_MAP[language];
  return collectUniqueAreas(hospitals)
    .map((area) => ({
      key: area.key,
      label: pickLocalizedText(area.en, area.hi, area.mr, language),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** Resolves a hospital's localized display name with fallback to canonical English. */
export function getLocalizedHospitalName(
  hospital: Pick<StrokeHospital, 'name' | 'name_hi' | 'name_mr'>,
  language: Language,
): string {
  return pickLocalizedText(
    hospital.name,
    hospital.name_hi,
    hospital.name_mr,
    language,
  );
}

/** Resolves a Pune area key or legacy subtitle into a localized display label. */
export function getLocalizedAreaName(
  areaOrKey: string,
  language: Language,
  hospitals: readonly StrokeHospital[] = PUNE_HOSPITALS,
): string {
  const areaByKey = collectUniqueAreas(hospitals).find(
    (entry) => entry.key === areaOrKey,
  );
  if (areaByKey) {
    return pickLocalizedText(
      areaByKey.en,
      areaByKey.hi,
      areaByKey.mr,
      language,
    );
  }
  if (language === 'en') {
    return areaOrKey;
  }
  const match = hospitals.find((hospital) => hospital.area === areaOrKey);
  if (!match) {
    return areaOrKey;
  }
  return pickLocalizedText(areaOrKey, match.area_hi, match.area_mr, language);
}
