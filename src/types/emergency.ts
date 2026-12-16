export type EmergencyCategory = 'neuro' | 'cardiac' | 'airway' | 'trauma';

export type AcuityTier =
  | 'RESUSCITATION_IMMEDIATE'
  | 'HYPERACUTE_SPECIALTY'
  | 'URGENT_STABILIZATION'
  | 'OBSERVE_CONSERVATIVE';

export type HospitalCapability =
  | 'stroke_center'
  | 'thrombectomy_24x7'
  | 'cath_lab_24x7'
  | 'respiratory_icu'
  | 'trauma_level_1'
  | 'stabilization_basic';

export type CoachMode =
  | 'none'
  | 'cpr_adult'
  | 'cpr_infant'
  | 'choking_adult'
  | 'choking_infant'
  | 'bleeding_tourniquet';

export type PatientAgeGroup = 'adult_child' | 'infant_under_1';

export interface ClinicalTriageVector {
  category: EmergencyCategory;
  severity: 'EMERGENCY_ESCALATE' | 'LOW_SUSPICION_MONITOR';
  acuityTier: AcuityTier;
  bypassPrimaryClinic: boolean;
  requiredCapabilities: HospitalCapability[];
  clinicalFlags: string[];
  coachMode: CoachMode;
  stopWarnings: string[];
  lkwElapsedMin: number | null;
  erBriefingSummary: string;
}

export interface SymptomAssistPrior {
  scores: Record<EmergencyCategory, number>;
  detectedFlags: string[];
  confidence: number;
  source: 'offline_lattice' | 'gemini_fused';
}
