export interface CityLocality {
  id: string;
  en: string;
  hi?: string;
  mr?: string;
  lat: number;
  lng: number;
}

export interface CityRecord {
  id: string;
  en: string;
  hi?: string;
  mr?: string;
  lat: number;
  lng: number;
  hasHospitalData?: boolean;
  localities?: CityLocality[];
}

export interface DistrictRecord {
  code: string;
  en: string;
  hi?: string;
  mr?: string;
  cities: CityRecord[];
}

export interface StateRecord {
  code: string;
  en: string;
  hi?: string;
  mr?: string;
  districts: DistrictRecord[];
}

export interface LocationsDataset {
  version: number;
  states: StateRecord[];
}

/** Flattened city row with its parent state/district labels resolved. */
export interface FlatCity {
  id: string;
  en: string;
  hi?: string;
  mr?: string;
  lat: number;
  lng: number;
  hasHospitalData: boolean;
  localities: readonly CityLocality[];
  stateCode: string;
  stateEn: string;
  stateHi?: string;
  stateMr?: string;
  districtCode: string;
  districtEn: string;
  districtHi?: string;
  districtMr?: string;
}

export interface StateOption {
  code: string;
  label: string;
}

export interface DistrictOption {
  code: string;
  label: string;
}
