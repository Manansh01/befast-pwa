import rawHospitals from './hospitals.json';
import type { HospitalArea, Language, StrokeHospital } from '../types/stroke';

const LOCALE_COLLATE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export const PUNE_HOSPITALS: StrokeHospital[] =
  rawHospitals as StrokeHospital[];

export interface LocalizedAreaOption {
  key: string;
  label: string;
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

export const PUNE_AREAS: string[] = collectUniqueAreas(PUNE_HOSPITALS)
  .map((area) => area.key)
  .sort((a, b) => a.localeCompare(b));

export function getLocalizedAreaOptions(
  language: Language,
  hospitals: readonly StrokeHospital[] = PUNE_HOSPITALS,
): LocalizedAreaOption[] {
  const locale = LOCALE_COLLATE_MAP[language];
  const uniqueAreas = collectUniqueAreas(hospitals);

  return uniqueAreas
    .map((area) => {
      const label =
        language === 'hi'
          ? area.hi.trim() || area.en
          : language === 'mr'
            ? area.mr.trim() || area.en
            : area.en;
      return { key: area.key, label };
    })
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

export function getLocalizedHospitalName(
  hospital: Pick<StrokeHospital, 'name' | 'name_hi' | 'name_mr'>,
  language: Language,
): string {
  if (language === 'hi') {
    const hi = hospital.name_hi?.trim();
    return hi && hi.length > 0 ? hi : hospital.name;
  }
  if (language === 'mr') {
    const mr = hospital.name_mr?.trim();
    return mr && mr.length > 0 ? mr : hospital.name;
  }
  return hospital.name;
}

export function getLocalizedAreaName(
  areaOrKey: string,
  language: Language,
  hospitals: readonly StrokeHospital[] = PUNE_HOSPITALS,
): string {
  const areaByKey = collectUniqueAreas(hospitals).find(
    (entry) => entry.key === areaOrKey,
  );
  if (areaByKey) {
    if (language === 'hi') {
      return areaByKey.hi.trim() || areaByKey.en;
    }
    if (language === 'mr') {
      return areaByKey.mr.trim() || areaByKey.en;
    }
    return areaByKey.en;
  }

  if (language === 'en') {
    return areaOrKey;
  }
  const match = hospitals.find((hospital) => hospital.area === areaOrKey);
  if (!match) {
    return areaOrKey;
  }
  if (language === 'hi') {
    const hi = match.area_hi?.trim();
    return hi && hi.length > 0 ? hi : areaOrKey;
  }
  const mr = match.area_mr?.trim();
  return mr && mr.length > 0 ? mr : areaOrKey;
}
