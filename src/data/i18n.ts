import rawI18n from './i18n.json';
import type { BefastDomain, Language } from '../types/stroke';

interface BefastPromptCopy {
  letter: string;
  title: string;
  instruction: string;
}

interface TranslationSchema {
  appTitle: string;
  documentTitle: string;
  emergencyBanner: string;
  call108Cta: string;
  headerCall108Cta: string;
  headerCall108Compact: string;
  languageLabels: Record<Language, string>;
  shortLanguageLabels: Record<Language, string>;
  answers: {
    yes: string;
    no: string;
    unsure: string;
  };
  wizard: {
    stepIndicator: string;
    stepAnnouncement: string;
    listenCta: string;
    stopListeningCta: string;
    backCta: string;
    languageGroupLabel: string;
    ttsUnavailableNote: string;
    ttsFallbackNote: string;
    voiceLanguageNames: Record<Language | 'other', string>;
  };
  theme: {
    toDark: string;
    toLight: string;
    hapticsOn: string;
    hapticsOff: string;
    reduceMotionLabel: string;
    reduceMotionOn: string;
    reduceMotionOff: string;
    guideOpen: string;
    guideClose: string;
    preferencesOpen: string;
    preferencesTitle: string;
    preferencesClose: string;
    appearanceLabel: string;
    motionLabel: string;
    hapticsLabel: string;
    guideSectionLabel: string;
  };
  home: {
    brandSubtitle: string;
    splashTagline: string;
    skipIntroCta: string;
    headline: string;
    subheadline: string;
    startCheckCta: string;
    resumeCheckCta: string;
    startFreshCta: string;
    pausedStepNote: string;
    stepCheck: string;
    stepDecide: string;
    stepAct: string;
    signsSectionTitle: string;
    signsGroupLabel: string;
    notDiagnosis: string;
    whyTrust: string;
    whyTrustBody: string;
    offlineBadge: string;
    privateBadge: string;
    languagesBadge: string;
  };
  pwa: {
    installBannerText: string;
    installCta: string;
    dismissCta: string;
    offlineReadyToast: string;
  };
  errorBoundary: {
    title: string;
    body: string;
    retryCta: string;
  };
  handoff: {
    escalateTitle: string;
    escalateSubtitle: string;
    call108NowCta: string;
    reasonLabel: string;
    reasonPositive: string;
    reasonUnsure: string;
    reasonNoSigns: string;
    monitorTitle: string;
    monitorBody: string;
    startOverCta: string;
  };
  befast: Record<BefastDomain, BefastPromptCopy>;
  lastKnownWell: {
    label: string;
    hint: string;
    options: {
      within30Min: string;
      min30To3Hr: string;
      hr3To4Half: string;
      over4HalfOrWakeUp: string;
      unsure: string;
    };
  };
  escalation: {
    sectionTitle: string;
    findingNearest: string;
    locatingStatus: string;
    gpsActiveNotice: string;
    gpsCoarseNotice: string;
    gpsRefinedNotice: string;
    gpsUnavailableNotice: string;
    gpsTimeoutNotice: string;
    insecureNotice: string;
    unsupportedNotice: string;
    gpsDeniedNotice: string;
    retryGpsCta: string;
    cityResultsPrefix: string;
    bundledPuneNotice: string;
    noCoverageTitle: string;
    noCoverageBody: string;
    yourLocationLabel: string;
    localitiesLabel: string;
    allLocalitiesChip: string;
    approximateBadge: string;
    kmAway: string;
    selectedAreaBadge: string;
    comprehensiveCenter: string;
    primaryCenter: string;
    unverifiedPhoneNote: string;
    openMapsDirections: string;
    callEmergencyDesk: string;
    callingLabel: string;
    showAllHospitals: string;
    showTopFive: string;
    jumpHospitals: string;
    jumpPassport: string;
  };
  location: {
    searchLabel: string;
    searchPlaceholder: string;
    noResults: string;
    resultsLabel: string;
    selectedCityLabel: string;
    useMyLocation: string;
    recentCityChip: string;
    puneChip: string;
  };
  passport: {
    title: string;
    positiveSigns: string;
    unsureSigns: string;
    noneReported: string;
    lastKnownWell: string;
    bloodThinnersQuestion: string;
    bloodThinnerOptions: {
      yes: string;
      no: string;
      unknown: string;
    };
    patientAge: string;
    patientAgePlaceholder: string;
    familyContact: string;
    familyContactPlaceholder: string;
    shareWhatsApp: string;
    shareSms: string;
    copySummaryCta: string;
    copiedCta: string;
    copiedAnnouncement: string;
    copyFailedNote: string;
    lkwUnsetPrompt: string;
    lkwElapsedLabel: string;
    lkwDurationHoursMins: string;
    lkwDurationMins: string;
    storageUnavailableNote: string;
    showQrToErDoctor: string;
    qrAltLabel: string;
    clearPassportCta: string;
    savedDetailsBannerWithDate: string;
    savedDetailsBannerNoDate: string;
    confirmUseSavedCta: string;
    clearBannerCta: string;
    unconfirmedBadge: string;
    privacyNote: string;
  };
}

export const I18N = rawI18n satisfies Record<Language, TranslationSchema>;
