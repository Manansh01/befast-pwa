/** Canonical emergency ambulance tel URI required on every screen (Invariant I3). */
export const AMBULANCE_TEL_URI = 'tel:108';

/** Secondary Indian national emergency & highway trauma helplines. */
export const INDIA_HELPLINES = {
  erss112: 'tel:112',
  highway1033: 'tel:1033',
} as const;

/** LocalStorage keys partitioned into UI preferences, Medical ID, and Passport intake. */
export const STORAGE_KEYS = {
  language: 'befast_language',
  theme: 'befast_theme',
  haptics: 'befast_haptics',
  reduceMotion: 'befast_reduce_motion',
  installDismissed: 'befast_install_dismissed',
  offlineToastShown: 'befast_offline_toast_shown',
  pranaSeenLaunch: 'prana_seen_launch',
  privacyAccepted: 'prana_privacy_accepted_v1',
  trainingDemoMode: 'prana_training_demo',
  voiceCoachDefault: 'prana_voice_coach_default',
  medicalProfile: 'prana_medical_profile_v1',
  otpDemoSession: 'prana_otp_session_v1',
  passportV2: 'befast.passport.v2',
  passportLegacyV1: 'befast_stroke_passport_v1',
  lastCity: 'befast_last_city',
  probe: '__befast_probe__',
} as const;

/**
 * Progressive geolocation, launch choreography, and interactive transducer timings.
 */
export const TIMINGS_MS = {
  introSplashMs: 1050,
  launchShowcaseMs: 7500,
  launchShowcaseHandoffStartMs: 6900,
  launchReducedMotionMs: 140,
  launchRPeakHapticMs: 1100,
  holdEmergencyDurationMs: 3000,
  retractAlertWindowMs: 10_000,
  ttsVoicesWaitCap: 1000,
  callPressedFeedback: 1200,
  copyFeedback: 3000,
  gpsCoarseTimeout: 4000,
  gpsRefineWindow: 12_000,
  gpsWatchTimeout: 10_000,
  gpsRefineMinUpdateInterval: 1500,
  gpsMaxAge: 60_000,
  offlineToastAutoHide: 4000,
  minuteInterval: 60_000,
  networkTimeoutMs: 2500,
} as const;

/** Hospital search limits. Results outside this radius are hidden to avoid
 * sending a user to a hospital in another city. */
export const MAX_HOSPITAL_SEARCH_RADIUS_KM = 75;

/** Number of city suggestions shown while typing in the fallback search. */
export const CITY_SEARCH_RESULT_LIMIT = 8;

/** Tactile vibration durations/patterns used when reduced motion is off. */
export const HAPTIC_PATTERNS = {
  answerTapMs: 10,
  holdTickMs: 14,
  escalationSequence: [40, 40, 40] as number[],
} as const;

/** Hospital finder list sizing. */
export const TOP_HOSPITALS_COUNT = 5;

/** Stroke & Emergency Passport input validation bounds and truncation limits. */
export const PASSPORT_LIMITS = {
  minAgeYears: 0,
  maxAgeYears: 120,
  maxAgeDigits: 3,
  minPhoneDigits: 7,
  maxPhoneDigits: 15,
  maxPhoneInputChars: 16,
  maxHospitalNameChars: 160,
  maxShortFieldChars: 80,
  qrCodeSizePx: 180,
  qrMarginSize: 2,
} as const;
