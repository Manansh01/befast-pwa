export type EmergencyCategory = 'neuro' | 'cardiac' | 'airway' | 'trauma';
export type AgeGroup = 'adult_child' | 'infant_under_1';
export type PatientAgeGroup = AgeGroup;
export type SignAnswer = 'no' | 'yes' | 'unsure' | 'unanswered';
export type TriState = 'yes' | 'no' | 'unknown';

export type Severity = 'EMERGENCY_ESCALATE' | 'LOW_SUSPICION_MONITOR';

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

export interface ClinicalTriageVector {
  category: EmergencyCategory;
  severity: Severity;
  acuityTier: AcuityTier;
  bypassPrimaryClinic: boolean;
  requiredCapabilities: HospitalCapability[];
  clinicalFlags: string[];
  coachMode: CoachMode;
  stopWarnings: string[];
  lkwElapsedMin: number | null;
  erBriefingSummary: string;
}

export interface NeuroSigns {
  balance: SignAnswer;
  eyes: SignAnswer;
  face: SignAnswer;
  arm: SignAnswer;
  speech: SignAnswer;
  lvoGazeOrSevereMotor?: SignAnswer;
  worstHeadacheNeckStiff?: SignAnswer;
  droppedResponsiveness?: SignAnswer;
  absentOrAgonalBreathing?: SignAnswer;
  activeSeizure?: SignAnswer;
  suspectedHypoglycemia?: SignAnswer;
}

export interface CardiacSigns {
  unresponsiveNotBreathing: SignAnswer;
  chestPainPressure: SignAnswer;
  coldSweatNauseaFaint: SignAnswer;
  acuteBreathlessnessAtRest: SignAnswer;
  shockPaleClammy: SignAnswer;
}

export interface AirwaySigns {
  unresponsiveNotBreathing?: SignAnswer;
  silentChoking: SignAnswer;
  forcefulCoughing: SignAnswer;
  anaphylaxisAirwaySwelling: SignAnswer;
  cyanosisOrNoSentences: SignAnswer;
  drowningOrSmoke: SignAnswer;
}

export interface TraumaSigns {
  unresponsiveNotBreathing?: SignAnswer;
  massiveArterialBleed: SignAnswer;
  cSpineOrHighEnergy: SignAnswer;
  severeHeadInjury: SignAnswer;
  majorBurns: SignAnswer;
  snakebite: SignAnswer;
  penetratingOrImpaled?: SignAnswer;
}

export interface PCDMInput {
  category: EmergencyCategory;
  ageGroup: AgeGroup;
  isAloneCaller: boolean;
  lkwElapsedMin: number | null;
  onBloodThinners: TriState;
  neuro?: NeuroSigns;
  cardiac?: CardiacSigns;
  airway?: AirwaySigns;
  trauma?: TraumaSigns;
}

export type SupportedLanguage = 'en' | 'hi' | 'mr';
export type ClarifierAnswer = 'yes' | 'no' | 'unsure';
export type FusionSource = 'offline_lattice' | 'gemini_fused';

export type SymptomActionMode =
  | 'LAUNCH_COACH_NOW'
  | 'ASK_CLARIFIER'
  | 'START_CATEGORY_TRIAGE'
  | 'CONSERVATIVE_ESCALATE';

export interface SymptomAssistPrior {
  scores: Record<EmergencyCategory, number>;
  detectedFlags: string[];
  confidence: number;
  source: FusionSource;
  clinicalSummary?: string;
  keyActionNote?: string;
}

export interface SymptomClarifierQuestion {
  id: string;
  targetCategory: EmergencyCategory;
  mapsToSign: string;
  prompt: string;
  tier: 0 | 1;
}

export interface SymptomFusionInput {
  freeText: string;
  language: SupportedLanguage;
  clarifierAnswers?: Partial<Record<string, ClarifierAnswer>>;
  onlinePrior?: SymptomAssistPrior | null;
  ageGroup?: AgeGroup;
}

export interface SymptomFusionDecision {
  fusedScores: Record<EmergencyCategory, number>;
  primaryCategory: EmergencyCategory;
  secondaryCategory?: EmergencyCategory;
  detectedFlags: string[];
  instantCoachOverride: CoachMode;
  actionMode: SymptomActionMode;
  nextClarifierQuestions: SymptomClarifierQuestion[];
  confidence: number;
  source: FusionSource;
  suggestedPreFillSigns?: Partial<Record<string, 'yes' | 'unsure'>>;
  redFlagFallbackTriggered: boolean;
}
