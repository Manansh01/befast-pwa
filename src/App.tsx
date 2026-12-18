import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HospitalFinder } from './components/HospitalFinder';
import { LaunchSplash } from './components/brand/LaunchSplash';
import { LiveCoachView } from './components/coaches/LiveCoachView';
import { ErDeskView } from './components/erdesk/ErDeskView';
import { PranaHome } from './components/home/PranaHome';
import { BottomDock, type ActiveDockTab } from './components/shell/BottomDock';
import { OtpVerifySheet } from './components/shell/OtpVerifySheet';
import { PrivacyNoticeModal } from './components/shell/PrivacyNoticeModal';
import { RightsModal } from './components/shell/RightsModal';
import { SettingsSheet } from './components/shell/SettingsSheet';
import { TopChrome } from './components/shell/TopChrome';
import { WalletIdModal } from './components/shell/WalletIdModal';
import { SymptomAssistantSheet } from './components/symptom/SymptomAssistantSheet';
import { EmergencyEscalationView } from './components/triage/EmergencyEscalationView';
import { PranaTriageWizard } from './components/triage/PranaTriageWizard';

const LazyStrokePassportCard = lazy(() =>
  import('./components/StrokePassportCard').then((module) => ({
    default: module.StrokePassportCard,
  })),
);

import { STORAGE_KEYS } from './constants/app';
import { I18N } from './data/i18n';
import { INDIA_HOSPITALS } from './data/indiaHospitals';
import {
  getCityById,
  getLastCityId,
  getLocalizedCityName,
} from './data/locations';
import { PRANA_COPY } from './data/pranaCopy';
import { M4_COPY } from './data/m4Copy';
import { queryHospitalsFromDb, saveProfileToDb } from './db/pranaDb';
import type { RankedHospital } from './engine/hospitalRanker';
import { BEFAST_DOMAINS, type TriageOutcome } from './engine/triageEngine';
import { usePwaLifecycle } from './hooks/usePwaLifecycle';
import { useReducedMotionPref } from './hooks/useReducedMotionPref';
import { useTheme } from './hooks/useTheme';
import { useViewTransition } from './hooks/viewTransition';
import { useWakeLock } from './hooks/useWakeLock';
import { evaluatePCDM } from './lib/pcdm';
import {
  dispatchPreAlertOfflineFirst,
  flushOutboxQueue,
  initializeOfflineHospitals,
  retractPreAlertOfflineFirst,
  syncDistrictDelta,
} from './services/syncEngine';
import type {
  AgeGroup,
  ClinicalTriageVector,
  CoachMode,
  EmergencyCategory,
  SignAnswer,
  SymptomFusionDecision,
  TriState,
} from './types/emergency';
import type {
  CapableHospitalResult,
  EmergencyHospital,
} from './types/hospital';
import type { MedicalProfile } from './types/passport';
import type { CallerSessionState, PreAlertPayload } from './types/prealert';
import type { BefastDomain, Language } from './types/stroke';
import {
  isHapticsSupported,
  readStoredHapticsEnabled,
  vibrateEscalation,
  writeStoredHapticsEnabled,
} from './utils/haptics';
import {
  acceptPrivacyNotice,
  clearCallerSession,
  DEFAULT_CALLER_SESSION,
  hasAcceptedPrivacyNotice,
  loadCallerSession,
  loadMedicalProfile,
  readTrainingDemoMode,
  readVoiceCoachDefault,
  saveMedicalProfile,
  writeTrainingDemoMode,
  writeVoiceCoachDefault,
} from './utils/medicalProfile';
import { readStorageItem, writeStorageItem } from './utils/storage';
import { stopSpeech } from './utils/tts';

type AppView =
  'home' | 'triage' | 'coach' | 'escalation' | 'ers' | 'passport' | 'erDesk';

function isValidLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'hi' || value === 'mr';
}

function readStoredLanguage(): Language {
  const stored = readStorageItem(STORAGE_KEYS.language);
  return isValidLanguage(stored) ? stored : 'en';
}

function readInitialShortcutView(): {
  view: AppView;
  coach: Exclude<CoachMode, 'none'>;
} {
  try {
    if (typeof window === 'undefined') {
      return { view: 'home', coach: 'cpr_adult' };
    }
    const params = new URLSearchParams(window.location.search);
    const sc = params.get('shortcut');
    if (
      window.location.pathname.endsWith('/er-desk') ||
      params.get('erDesk') === '1' ||
      sc === 'er-desk'
    ) {
      return { view: 'erDesk', coach: 'cpr_adult' };
    }
    if (sc === 'ers') {
      return { view: 'ers', coach: 'cpr_adult' };
    }
    if (sc === 'passport') {
      return { view: 'passport', coach: 'cpr_adult' };
    }
    if (sc === 'cpr') {
      return { view: 'coach', coach: 'cpr_adult' };
    }
  } catch {
    // Ignore restricted search parsing failures.
  }
  return { view: 'home', coach: 'cpr_adult' };
}

function buildLegacyOutcomeFromVector(
  vector: ClinicalTriageVector,
  signs: Record<string, SignAnswer>,
): TriageOutcome {
  const positiveSigns: BefastDomain[] = [];
  const unsureSigns: BefastDomain[] = [];

  if (vector.category === 'neuro') {
    for (const domain of BEFAST_DOMAINS) {
      const val = signs[domain];
      if (val === 'yes') positiveSigns.push(domain);
      else if (val === 'unsure') unsureSigns.push(domain);
    }
  }

  const hasYes =
    positiveSigns.length > 0 ||
    Object.values(signs).includes('yes') ||
    vector.clinicalFlags.includes('POSSIBLE_ARREST');

  return {
    severity: vector.severity,
    escalateImmediately: vector.severity === 'EMERGENCY_ESCALATE',
    positiveSigns,
    unsureSigns,
    showAmbulance108: true,
    ambulanceTelUri: 'tel:108',
    reasonCode:
      vector.severity === 'LOW_SUSPICION_MONITOR'
        ? 'NO_SIGNS_REPORTED'
        : hasYes
          ? 'POSITIVE_SIGN_DETECTED'
          : 'UNSURE_SIGN_CONSERVATIVE_ESCALATION',
  };
}

/**
 * Root Prana 108 application shell pairing the 7.5s every-launch ECG-to-Heart
 * showcase with Daylight Clinical / Matte Graphite UI, floating capsule dock,
 * Privacy/Law/OTP sheets, 4-category PCDM triage, live coaches, and CMP-SFL Assistant.
 */
export default function App() {
  const [initialShortcut] = useState(readInitialShortcutView);
  const [language, setLanguage] = useState<Language>(readStoredLanguage);
  const { theme, setTheme } = useTheme();
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    readStoredHapticsEnabled,
  );
  const [hapticsSupported] = useState<boolean>(isHapticsSupported);
  const { reducedMotion, toggle: handleToggleReducedMotion } =
    useReducedMotionPref();

  const [voiceCoachDefault, setVoiceCoachDefault] = useState<boolean>(
    readVoiceCoachDefault,
  );
  const [trainingDemoMode, setTrainingDemoMode] =
    useState<boolean>(readTrainingDemoMode);
  const [callerSession, setCallerSession] =
    useState<CallerSessionState>(loadCallerSession);
  const [medicalProfile, setMedicalProfile] =
    useState<MedicalProfile>(loadMedicalProfile);

  const [showIntro, setShowIntro] = useState<boolean>(
    initialShortcut.view !== 'erDesk',
  );
  const [activeView, setActiveView] = useState<AppView>(initialShortcut.view);

  // Modals & bottom sheets
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(
    () => !hasAcceptedPrivacyNotice(),
  );
  const [isFirstRunPrivacy, setIsFirstRunPrivacy] = useState<boolean>(
    () => !hasAcceptedPrivacyNotice(),
  );
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRightsModal, setShowRightsModal] = useState<boolean>(false);
  const [showOtpSheet, setShowOtpSheet] = useState<boolean>(false);
  const [showWalletCard, setShowWalletCard] = useState<boolean>(false);
  const [showSymptomAssistant, setShowSymptomAssistant] =
    useState<boolean>(false);
  const [symptomInitialQuery, setSymptomInitialQuery] = useState<string>('');

  // Hold-3s emergency pre-alert & 10s retract safety window
  const [preAlertActive, setPreAlertActive] = useState<boolean>(false);
  const [activePreAlertId, setActivePreAlertId] = useState<string | null>(null);
  const [retractSecondsLeft, setRetractSecondsLeft] = useState<number | null>(
    null,
  );
  const [dbHospitals, setDbHospitals] =
    useState<readonly EmergencyHospital[]>(INDIA_HOSPITALS);

  // 4-category triage, Live Coach, and GH-CWR hospital state
  const [activeCategory, setActiveCategory] =
    useState<EmergencyCategory>('neuro');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('adult_child');
  const [isAloneCaller, setIsAloneCaller] = useState<boolean>(false);
  const [lkwElapsedMin, setLkwElapsedMin] = useState<number | null>(null);
  const [onBloodThinners, setOnBloodThinners] = useState<TriState>(
    medicalProfile.onBloodThinners,
  );
  const [wizardPreFill, setWizardPreFill] = useState<
    Partial<Record<string, SignAnswer>> | undefined
  >(undefined);
  const [activeCoachMode, setActiveCoachMode] = useState<
    Exclude<CoachMode, 'none'>
  >(initialShortcut.coach);
  const [tourniquetAppliedIso, setTourniquetAppliedIso] = useState<
    string | null
  >(null);
  const [pcdmVector, setPcdmVector] = useState<ClinicalTriageVector | null>(
    null,
  );
  const [outcome, setOutcome] = useState<TriageOutcome | null>(null);
  const [triageEpisodeId, setTriageEpisodeId] = useState<number>(1);
  const [topHospital, setTopHospital] = useState<
    RankedHospital | CapableHospitalResult | undefined
  >(undefined);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [wizardFocusTrigger, setWizardFocusTrigger] = useState<number>(0);

  const escalateHeadingRef = useRef<HTMLHeadingElement>(null);

  const copy = I18N[language];
  const pranaCopy = PRANA_COPY[language];
  const { startTransition } = useViewTransition(reducedMotion);

  const pwa = usePwaLifecycle(!showIntro && activeView !== 'home', !showIntro);
  // Keep screen awake during active triage, coaches, escalation, ERs, or passport
  useWakeLock(!showIntro && activeView !== 'home');

  const [activeCityId, setActiveCityId] = useState<string>(
    () => getLastCityId() ?? 'pune',
  );
  const activeCity = getCityById(activeCityId);
  const activeCityLabel = activeCity
    ? getLocalizedCityName(activeCity, language)
    : 'Pune';
  const isOfflineVerified =
    (typeof navigator !== 'undefined' &&
      Boolean(navigator.serviceWorker?.controller)) ||
    (activeCity?.hasHospitalData ?? true);

  const activeDistrictCode = activeCity?.districtCode ?? 'MH-PUN';

  useEffect(() => {
    let cancelled = false;
    void initializeOfflineHospitals()
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setDbHospitals(rows);
        }
        return syncDistrictDelta(activeDistrictCode);
      })
      .then(async (syncResult) => {
        if (!cancelled && syncResult.syncedCount > 0) {
          const updated = await queryHospitalsFromDb();
          if (!cancelled && updated.length > 0) {
            setDbHospitals(updated);
          }
        }
      })
      .catch(() => {
        // Silent deterministic offline fallback preserves INDIA_HOSPITALS.
      });

    const handleOnline = () => {
      void flushOutboxQueue().catch(() => {});
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [activeDistrictCode]);

  const handleDistrictSync = useCallback(async (districtCode: string) => {
    setActiveCityId(getLastCityId() ?? 'pune');
    const res = await syncDistrictDelta(districtCode).catch(() => ({
      syncedCount: 0,
      source: 'offline_idb' as const,
    }));
    if (res.syncedCount > 0) {
      const updated = await queryHospitalsFromDb();
      if (updated.length > 0) {
        setDbHospitals(updated);
      }
    }
  }, []);

  const handleHospitalAdded = useCallback((hospital: EmergencyHospital) => {
    setDbHospitals((prev) => [hospital, ...prev]);
  }, []);

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.title = pranaCopy.brandTitle;
    } catch {
      // Ignore DOM metadata update failures in restricted environments.
    }
  }, [language, pranaCopy.brandTitle]);

  useEffect(() => {
    try {
      window.scrollTo?.({ top: 0, behavior: 'auto' });
    } catch {
      // Ignore restricted scroll API failures in headless environments.
    }
    if (activeView === 'escalation' && pcdmVector) {
      escalateHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [activeView, pcdmVector]);

  useEffect(() => {
    if (retractSecondsLeft === null || retractSecondsLeft <= 0) {
      return;
    }
    const id = window.setTimeout(() => {
      setRetractSecondsLeft((prev) =>
        prev !== null && prev > 1 ? prev - 1 : null,
      );
    }, 1000);
    return () => window.clearTimeout(id);
  }, [retractSecondsLeft]);

  const handleLanguageChange = useCallback((nextLanguage: Language) => {
    stopSpeech();
    setLanguage(nextLanguage);
    writeStorageItem(STORAGE_KEYS.language, nextLanguage);
  }, []);

  const handleToggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      writeStoredHapticsEnabled(next);
      return next;
    });
  }, []);

  const handleToggleVoiceCoachDefault = useCallback(() => {
    setVoiceCoachDefault((prev) => {
      const next = !prev;
      writeVoiceCoachDefault(next);
      return next;
    });
  }, []);

  const handleToggleTrainingDemoMode = useCallback(() => {
    setTrainingDemoMode((prev) => {
      const next = !prev;
      writeTrainingDemoMode(next);
      return next;
    });
  }, []);

  const handleSaveMedicalProfile = useCallback((next: MedicalProfile) => {
    const saved = saveMedicalProfile(next);
    setMedicalProfile(saved);
    setOnBloodThinners(saved.onBloodThinners);
    void saveProfileToDb(saved);
  }, []);

  const handleHoldTriggered = useCallback(() => {
    const alertId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `alert-${Date.now()}`;
    setPreAlertActive(true);
    setActivePreAlertId(alertId);
    setRetractSecondsLeft(10);
    setLiveAnnouncement(pranaCopy.home.dispatchedBanner);

    const payload: PreAlertPayload = {
      alertId,
      targetHospitalId: topHospital?.id ?? '',
      targetHospitalName: topHospital?.name ?? 'Nearest 108 Receiving ER',
      cityId: activeCityId,
      emergencyType: pcdmVector?.category ?? activeCategory,
      acuityTier: pcdmVector?.acuityTier ?? 'RESUSCITATION_IMMEDIATE',
      clinicalFlags: pcdmVector?.clinicalFlags ?? ['HOLD_3S_PANIC_PREALERT'],
      erBriefingSummary:
        pcdmVector?.erBriefingSummary ??
        'Prana 108 3-second Hold Panic Pre-Alert dispatched from bystander.',
      timelineEvents: [],
      isTrainingDemo: trainingDemoMode,
      createdAtIso: new Date().toISOString(),
    };
    void dispatchPreAlertOfflineFirst(
      payload,
      callerSession.isOtpVerified,
    ).catch(() => {});
  }, [
    activeCategory,
    activeCityId,
    callerSession.isOtpVerified,
    pcdmVector,
    pranaCopy.home.dispatchedBanner,
    topHospital,
    trainingDemoMode,
  ]);

  const handleRetractPreAlert = useCallback(() => {
    const retractId = activePreAlertId;
    setPreAlertActive(false);
    setActivePreAlertId(null);
    setRetractSecondsLeft(null);
    if (retractId) {
      void retractPreAlertOfflineFirst(retractId).catch(() => {});
    }
  }, [activePreAlertId]);

  const handleSelectCategory = useCallback(
    (
      category: EmergencyCategory,
      preFill?: Partial<Record<string, SignAnswer>>,
    ) => {
      startTransition(() => {
        setActiveCategory(category);
        setWizardPreFill(preFill);
        setPcdmVector(null);
        setOutcome(null);
        setTriageEpisodeId((prev) => prev + 1);
        setActiveView('triage');
        setWizardFocusTrigger((prev) => prev + 1);
      });
    },
    [startTransition],
  );

  const handleOpenCoach = useCallback(
    (
      coach: Exclude<CoachMode, 'none'>,
      existingVector?: ClinicalTriageVector,
      signs: Record<string, SignAnswer> = {},
    ) => {
      stopSpeech();
      startTransition(() => {
        const vector =
          existingVector ??
          evaluatePCDM({
            category: coach.startsWith('cpr')
              ? 'cardiac'
              : coach.startsWith('choking')
                ? 'airway'
                : 'trauma',
            ageGroup,
            isAloneCaller,
            lkwElapsedMin,
            onBloodThinners,
            ...(coach.startsWith('cpr')
              ? {
                  cardiac: {
                    unresponsiveNotBreathing: 'yes',
                    chestPainPressure: 'unanswered',
                    coldSweatNauseaFaint: 'unanswered',
                    acuteBreathlessnessAtRest: 'unanswered',
                    shockPaleClammy: 'unanswered',
                  },
                }
              : coach.startsWith('choking')
                ? {
                    airway: {
                      silentChoking: 'yes',
                      forcefulCoughing: 'no',
                      anaphylaxisAirwaySwelling: 'unanswered',
                      cyanosisOrNoSentences: 'unanswered',
                      drowningOrSmoke: 'unanswered',
                    },
                  }
                : {
                    trauma: {
                      massiveArterialBleed: 'yes',
                      cSpineOrHighEnergy: 'unanswered',
                      severeHeadInjury: 'unanswered',
                      majorBurns: 'unanswered',
                      snakebite: 'unanswered',
                    },
                  }),
          });
        setPcdmVector(vector);
        setOutcome(buildLegacyOutcomeFromVector(vector, signs));
        setActiveCoachMode(coach);
        setActiveView('coach');
        vibrateEscalation(hapticsEnabled);
      });
    },
    [
      ageGroup,
      hapticsEnabled,
      isAloneCaller,
      lkwElapsedMin,
      onBloodThinners,
      startTransition,
    ],
  );

  const handleCprBypass = useCallback(() => {
    handleOpenCoach(ageGroup === 'infant_under_1' ? 'cpr_infant' : 'cpr_adult');
  }, [ageGroup, handleOpenCoach]);

  const handleSymptomSubmit = useCallback((query: string) => {
    setSymptomInitialQuery(query);
    setShowSymptomAssistant(true);
  }, []);

  const handleSymptomLaunchCoach = useCallback(
    (coach: Exclude<CoachMode, 'none'>, decision: SymptomFusionDecision) => {
      setShowSymptomAssistant(false);
      if (decision.detectedFlags.includes('PEDIATRIC_INFANT_CUE')) {
        setAgeGroup('infant_under_1');
      }
      handleOpenCoach(coach);
    },
    [handleOpenCoach],
  );

  const handleSymptomStartTriage = useCallback(
    (category: EmergencyCategory, decision: SymptomFusionDecision) => {
      setShowSymptomAssistant(false);
      if (decision.detectedFlags.includes('PEDIATRIC_INFANT_CUE')) {
        setAgeGroup('infant_under_1');
      }
      handleSelectCategory(
        category,
        decision.suggestedPreFillSigns as
          Partial<Record<string, SignAnswer>> | undefined,
      );
    },
    [handleSelectCategory],
  );

  const handleTriageComplete = useCallback(
    (vector: ClinicalTriageVector, signs: Record<string, SignAnswer>) => {
      startTransition(() => {
        setPcdmVector(vector);
        setOutcome(buildLegacyOutcomeFromVector(vector, signs));
        setActiveView('escalation');
        if (vector.severity === 'EMERGENCY_ESCALATE') {
          vibrateEscalation(hapticsEnabled);
          setLiveAnnouncement(vector.erBriefingSummary);
        } else {
          setLiveAnnouncement(copy.handoff.monitorTitle);
        }
      });
    },
    [copy.handoff.monitorTitle, hapticsEnabled, startTransition],
  );

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleStartOver = useCallback(() => {
    stopSpeech();
    handleSelectCategory(activeCategory);
  }, [activeCategory, handleSelectCategory]);

  const handleBackHome = useCallback(() => {
    stopSpeech();
    setActiveCityId(getLastCityId() ?? 'pune');
    startTransition(() => {
      setActiveView('home');
    });
  }, [startTransition]);

  const handleWipeComplete = useCallback(() => {
    const resetProfile = loadMedicalProfile();
    setMedicalProfile(resetProfile);
    setOnBloodThinners(resetProfile.onBloodThinners);
    setCallerSession(DEFAULT_CALLER_SESSION);
    setTrainingDemoMode(false);
    setVoiceCoachDefault(false);
    setActiveCityId(getLastCityId() ?? 'pune');
    setTopHospital(undefined);
    setOutcome(null);
    setPcdmVector(null);
  }, []);

  const activeDockTab: ActiveDockTab =
    activeView === 'passport'
      ? 'passport'
      : activeView === 'ers'
        ? 'ers'
        : activeView === 'triage' || activeView === 'coach'
          ? 'triage'
          : 'home';

  return (
    <>
      <div
        aria-hidden={showIntro ? 'true' : undefined}
        inert={showIntro}
        className="app-shell-enter min-h-dvh w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      >
        <div className="mx-auto w-full max-w-md flex flex-col">
          <div className="sticky top-0 z-30 w-full bg-[var(--bg-canvas)]/90 backdrop-blur-md">
            <TopChrome
              language={language}
              cityLabel={activeCityLabel}
              isOfflineVerified={isOfflineVerified}
              isOtpVerified={callerSession.isOtpVerified}
              isTrainingDemo={trainingDemoMode}
              onOpenSettings={() => setShowSettings(true)}
            />
          </div>

          <main className="safe-main-bottom w-full px-4 pt-0 pb-24 flex flex-col gap-3">
            <div aria-live="polite" aria-atomic="true" className="sr-only">
              {liveAnnouncement}
            </div>

            {pwa.showOfflineToast && activeView !== 'home' && (
              <div
                role="status"
                className="rounded-2xl border border-[var(--accent-emerald)]/40 bg-[var(--tint-teal-bg)] px-4 py-2.5 flex items-center justify-between gap-3 text-[14px] font-semibold text-[var(--tint-teal-fg)]"
              >
                <span>{copy.pwa.offlineReadyToast}</span>
                <button
                  type="button"
                  onClick={pwa.dismissOfflineToast}
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-transparent border-0 text-[14px] font-bold text-[var(--tint-teal-fg)] cursor-pointer"
                >
                  {copy.pwa.dismissCta}
                </button>
              </div>
            )}

            <ErrorBoundary language={language} onReset={handleBackHome}>
              {activeView !== 'home' && (
                <div>
                  <button
                    type="button"
                    onClick={handleBackHome}
                    className="min-h-[48px] min-w-[48px] inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-[15px] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-card)] cursor-pointer"
                  >
                    <ArrowLeft
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{pranaCopy.previewNotice.backToHome}</span>
                  </button>
                </div>
              )}

              {activeView === 'home' && (
                <PranaHome
                  language={language}
                  hapticsEnabled={hapticsEnabled}
                  isOtpVerified={callerSession.isOtpVerified}
                  isTrainingDemo={trainingDemoMode}
                  preAlertActive={preAlertActive}
                  retractSecondsLeft={retractSecondsLeft}
                  onHoldTriggered={handleHoldTriggered}
                  onRetractPreAlert={handleRetractPreAlert}
                  onOpenOtpVerify={() => setShowOtpSheet(true)}
                  onCprBypass={handleCprBypass}
                  onSelectCategory={(cat) => handleSelectCategory(cat)}
                  onSymptomSubmit={handleSymptomSubmit}
                />
              )}

              {activeView === 'triage' && (
                <PranaTriageWizard
                  key={`${activeCategory}-${triageEpisodeId}`}
                  category={activeCategory}
                  language={language}
                  ageGroup={ageGroup}
                  isAloneCaller={isAloneCaller}
                  lkwElapsedMin={lkwElapsedMin}
                  onBloodThinners={onBloodThinners}
                  voiceCoachEnabled={voiceCoachDefault}
                  hapticsEnabled={hapticsEnabled}
                  focusTrigger={wizardFocusTrigger}
                  initialPreFill={wizardPreFill}
                  onChangeAgeGroup={setAgeGroup}
                  onChangeAlone={setIsAloneCaller}
                  onChangeLkw={setLkwElapsedMin}
                  onChangeThinners={setOnBloodThinners}
                  onToggleVoice={handleToggleVoiceCoachDefault}
                  onInstantCoach={(coach, vector, signs) =>
                    handleOpenCoach(coach, vector, signs)
                  }
                  onComplete={handleTriageComplete}
                />
              )}

              {activeView === 'coach' && (
                <LiveCoachView
                  key={activeCoachMode}
                  coachMode={activeCoachMode}
                  language={language}
                  ageGroup={ageGroup}
                  hapticsEnabled={hapticsEnabled}
                  tourniquetAppliedIso={tourniquetAppliedIso}
                  onChangeAgeGroup={setAgeGroup}
                  onSwitchCoach={setActiveCoachMode}
                  onRecordTourniquet={() =>
                    setTourniquetAppliedIso(new Date().toISOString())
                  }
                  onOpenErs={() => startTransition(() => setActiveView('ers'))}
                  onViewEscalation={() =>
                    startTransition(() => setActiveView('escalation'))
                  }
                />
              )}

              {activeView === 'escalation' && pcdmVector && outcome && (
                <EmergencyEscalationView
                  key={triageEpisodeId}
                  language={language}
                  ageGroup={ageGroup}
                  vector={pcdmVector}
                  legacyOutcome={outcome}
                  headingRef={escalateHeadingRef}
                  triageEpisodeId={triageEpisodeId}
                  hospitalsData={dbHospitals}
                  topHospital={topHospital}
                  medicalProfile={medicalProfile}
                  isOtpVerified={callerSession.isOtpVerified}
                  onOpenOtp={() => setShowOtpSheet(true)}
                  onHospitalAdded={handleHospitalAdded}
                  onTopHospitalChange={setTopHospital}
                  onCityDistrictActive={(code) => void handleDistrictSync(code)}
                  onLaunchCoach={(coach) => handleOpenCoach(coach, pcdmVector)}
                  onAnnounce={setLiveAnnouncement}
                  onStartOver={handleStartOver}
                />
              )}

              {activeView === 'ers' && (
                <HospitalFinder
                  language={language}
                  triageVector={pcdmVector ?? undefined}
                  hospitalsData={dbHospitals}
                  isOtpVerified={callerSession.isOtpVerified}
                  onOpenOtp={() => setShowOtpSheet(true)}
                  onHospitalAdded={handleHospitalAdded}
                  onTopHospitalChange={setTopHospital}
                  onCityDistrictActive={(code) => void handleDistrictSync(code)}
                />
              )}

              {activeView === 'erDesk' && (
                <ErDeskView language={language} onExit={handleBackHome} />
              )}

              {activeView === 'passport' && (
                <section
                  aria-labelledby="passport-hub-heading"
                  className="w-full flex flex-col gap-4"
                >
                  <div className="clinical-card p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h1
                        id="passport-hub-heading"
                        className="m-0 text-[22px] font-extrabold text-[var(--text-primary)]"
                      >
                        {pranaCopy.dock.passport}
                      </h1>
                      <button
                        type="button"
                        onClick={() => setShowWalletCard(true)}
                        className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        <span>{pranaCopy.walletCard.printCta}</span>
                      </button>
                    </div>
                    <p className="m-0 text-[15px] text-[var(--text-secondary)]">
                      {medicalProfile.fullName
                        ? `${medicalProfile.fullName} · ${medicalProfile.bloodGroup}`
                        : pranaCopy.settings.medicalIdSection}
                    </p>
                  </div>

                  {outcome?.severity === 'EMERGENCY_ESCALATE' ? (
                    <Suspense
                      fallback={
                        <div
                          aria-hidden="true"
                          className="min-h-[320px] w-full rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse"
                        />
                      }
                    >
                      <LazyStrokePassportCard
                        key={triageEpisodeId}
                        language={language}
                        outcome={outcome}
                        triageVector={pcdmVector ?? undefined}
                        nearestHospital={topHospital}
                        medicalProfile={medicalProfile}
                        onAnnounce={setLiveAnnouncement}
                      />
                    </Suspense>
                  ) : (
                    <div className="clinical-card p-4 flex flex-col gap-3">
                      <p className="m-0 text-[16px] font-extrabold text-[var(--text-primary)]">
                        {M4_COPY[language].passportM4.standaloneTitle}
                      </p>
                      <p className="m-0 text-[14px] text-[var(--text-secondary)]">
                        {M4_COPY[language].passportM4.standaloneSub}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 text-[13px]">
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
                          <div className="text-[11px] font-bold uppercase text-[var(--text-secondary)]">
                            {M4_COPY[language].passportM4.abhaLabel}
                          </div>
                          <div className="font-mono-telemetry font-bold text-[var(--text-primary)]">
                            {medicalProfile.abhaId ||
                              M4_COPY[language].passportM4.notLinkedLabel}
                          </div>
                        </div>
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
                          <div className="text-[11px] font-bold uppercase text-[var(--text-secondary)]">
                            {M4_COPY[language].passportM4.bloodGroupLabel}
                          </div>
                          <div className="font-bold text-[var(--text-primary)]">
                            {medicalProfile.bloodGroup}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory('neuro')}
                        className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[17px] font-bold text-[var(--bg-surface)] cursor-pointer"
                      >
                        {pranaCopy.previewNotice.startBefastCta}
                      </button>
                    </div>
                  )}
                </section>
              )}
            </ErrorBoundary>
          </main>
        </div>

        <BottomDock
          language={language}
          activeTab={activeDockTab}
          onOpenPassport={() =>
            startTransition(() => setActiveView('passport'))
          }
          onOpenHospitals={() => startTransition(() => setActiveView('ers'))}
        />
      </div>

      {showIntro && (
        <LaunchSplash
          language={language}
          reducedMotion={reducedMotion}
          hapticsEnabled={hapticsEnabled}
          onComplete={handleCompleteIntro}
        />
      )}

      {!showIntro && showPrivacyModal && (
        <PrivacyNoticeModal
          language={language}
          isFirstRunPrompt={isFirstRunPrivacy}
          onAccept={() => {
            acceptPrivacyNotice();
            setIsFirstRunPrivacy(false);
            setShowPrivacyModal(false);
          }}
          onWipeComplete={handleWipeComplete}
          onClose={() => setShowPrivacyModal(false)}
        />
      )}

      {showSymptomAssistant && (
        <SymptomAssistantSheet
          language={language}
          ageGroup={ageGroup}
          initialQuery={symptomInitialQuery}
          onClose={() => setShowSymptomAssistant(false)}
          onLaunchCoach={handleSymptomLaunchCoach}
          onStartCategoryTriage={handleSymptomStartTriage}
        />
      )}

      {showSettings && (
        <SettingsSheet
          language={language}
          theme={theme}
          hapticsEnabled={hapticsEnabled}
          hapticsSupported={hapticsSupported}
          reducedMotion={reducedMotion}
          voiceCoachDefault={voiceCoachDefault}
          trainingDemoMode={trainingDemoMode}
          callerSession={callerSession}
          medicalProfile={medicalProfile}
          onClose={() => setShowSettings(false)}
          onLanguageChange={handleLanguageChange}
          onSetTheme={setTheme}
          onToggleHaptics={handleToggleHaptics}
          onToggleReducedMotion={handleToggleReducedMotion}
          onToggleVoiceCoachDefault={handleToggleVoiceCoachDefault}
          onToggleTrainingDemoMode={handleToggleTrainingDemoMode}
          onSaveMedicalProfile={handleSaveMedicalProfile}
          onOpenOtpVerify={() => {
            setShowSettings(false);
            setShowOtpSheet(true);
          }}
          onSignOutOtp={() => {
            clearCallerSession();
            setCallerSession(DEFAULT_CALLER_SESSION);
          }}
          onOpenWalletCard={() => {
            setShowSettings(false);
            setShowWalletCard(true);
          }}
          onOpenPrivacy={() => {
            setShowSettings(false);
            setIsFirstRunPrivacy(false);
            setShowPrivacyModal(true);
          }}
          onOpenRights={() => {
            setShowSettings(false);
            setShowRightsModal(true);
          }}
          onOpenErDesk={() => {
            setShowSettings(false);
            startTransition(() => setActiveView('erDesk'));
          }}
        />
      )}

      {showRightsModal && (
        <RightsModal
          language={language}
          onClose={() => setShowRightsModal(false)}
        />
      )}

      {showOtpSheet && (
        <OtpVerifySheet
          language={language}
          onVerified={(next) => setCallerSession(next)}
          onClose={() => setShowOtpSheet(false)}
        />
      )}

      {showWalletCard && (
        <WalletIdModal
          language={language}
          profile={medicalProfile}
          onClose={() => setShowWalletCard(false)}
        />
      )}
    </>
  );
}
