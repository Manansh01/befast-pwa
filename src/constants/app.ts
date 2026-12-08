/** Canonical emergency ambulance tel URI required on every screen (Invariant I3). */
export const AMBULANCE_TEL_URI = 'tel:108';

/** LocalStorage keys partitioned into UI preferences vs versioned Passport intake. */
export const STORAGE_KEYS = {
  language: 'befast_language',
  theme: 'befast_theme',
  haptics: 'befast_haptics',
  installDismissed: 'befast_install_dismissed',
  offlineToastShown: 'befast_offline_toast_shown',
  passportV2: 'befast.passport.v2',
  passportLegacyV1: 'befast_stroke_passport_v1',
  lastCity: 'befast_last_city',
  probe: '__befast_probe__',
} as const;

/**
 * Progressive geolocation timings. A coarse fix is accepted quickly so
 * hospital results are never blocked; a high-accuracy watch refines distance
 * badges afterwards without reordering the visible list.
 */
export const TIMINGS_MS = {
  ttsVoicesWaitCap: 1000,
  callPressedFeedback: 1200,
  copyFeedback: 3000,
  /** @deprecated Superseded by gpsCoarseTimeout; retained until useGeolocation ships. */
  gpsHardTimeout: 4000,
  gpsCoarseTimeout: 5000,
  gpsRefineWindow: 12_000,
  gpsWatchTimeout: 10_000,
  gpsRefineMinUpdateInterval: 1500,
  gpsMaxAge: 60_000,
  offlineToastAutoHide: 4000,
  minuteInterval: 60_000,
} as const;

/** Hospital search limits. Results outside this radius are hidden to avoid
 * sending a user to a hospital in another city. */
export const MAX_HOSPITAL_SEARCH_RADIUS_KM = 75;

/** Number of city suggestions shown while typing in the fallback search. */
export const CITY_SEARCH_RESULT_LIMIT = 8;

/** Tactile vibration durations/patterns used when reduced motion is off. */
export const HAPTIC_PATTERNS = {
  answerTapMs: 10,
  escalationSequence: [40, 40, 40] as number[],
} as const;

/** Hospital finder list sizing & Pune geographic bounds. */
export const TOP_HOSPITALS_COUNT = 5;

/** Stroke Passport input validation bounds and truncation limits. */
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
