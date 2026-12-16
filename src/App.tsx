import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  CreditCard,
  MapPin,
  PhoneCall,
  QrCode,
  RotateCcw,
} from 'lucide-react';
import { BefastWizard } from './components/BefastWizard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EscalationHero } from './components/EscalationHero';
import { HospitalFinder } from './components/HospitalFinder';
import { MonitorView } from './components/MonitorView';
import { LaunchSplash } from './components/brand/LaunchSplash';
import { PranaHome } from './components/home/PranaHome';
import { BottomDock, type ActiveDockTab } from './components/shell/BottomDock';
import { OtpVerifySheet } from './components/shell/OtpVerifySheet';
import { PrivacyNoticeModal } from './components/shell/PrivacyNoticeModal';
import { RightsModal } from './components/shell/RightsModal';
import { SettingsSheet } from './components/shell/SettingsSheet';
import { TopChrome } from './components/shell/TopChrome';
import { WalletIdModal } from './components/shell/WalletIdModal';

const LazyStrokePassportCard = lazy(() =>
  import('./components/StrokePassportCard').then((module) => ({
    default: module.StrokePassportCard,
  })),
);
import { AMBULANCE_TEL_URI, STORAGE_KEYS } from './constants/app';
import { I18N } from './data/i18n';
import {
  getCityById,
  getLastCityId,
  getLocalizedCityName,
} from './data/locations';
import { PRANA_COPY } from './data/pranaCopy';
import type { RankedHospital } from './engine/hospitalRanker';
import {
  BEFAST_DOMAINS,
  DEFAULT_BEFAST_RESPONSES,
  type TriageOutcome,
} from './engine/triageEngine';
import { usePwaLifecycle } from './hooks/usePwaLifecycle';
import { useReducedMotionPref } from './hooks/useReducedMotionPref';
import { useTheme } from './hooks/useTheme';
import { useViewTransition } from './hooks/viewTransition';
import { useWakeLock } from './hooks/useWakeLock';
import type { EmergencyCategory } from './types/emergency';
import type { MedicalProfile } from './types/passport';
import type { CallerSessionState } from './types/prealert';
import type { BefastResponses, Language } from './types/stroke';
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
  'home' | 'triage' | 'escalation' | 'monitor' | 'ers' | 'passport' | 'preview';

function isValidLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'hi' || value === 'mr';
}

function readStoredLanguage(): Language {
  const stored = readStorageItem(STORAGE_KEYS.language);
  return isValidLanguage(stored) ? stored : 'en';
}

function readInitialShortcutView(): {
  view: AppView;
  previewTag: string | null;
} {
  try {
    if (typeof window === 'undefined') {
      return { view: 'home', previewTag: null };
    }
    const sc = new URLSearchParams(window.location.search).get('shortcut');
    if (sc === 'ers') {
      return { view: 'ers', previewTag: null };
    }
    if (sc === 'passport') {
      return { view: 'passport', previewTag: null };
    }
    if (sc === 'cpr') {
      return { view: 'preview', previewTag: 'CPR Coach (110 BPM)' };
    }
  } catch {
    // Ignore restricted search parsing failures.
  }
  return { view: 'home', previewTag: null };
}

function formatStepAnnouncement(stepIndex: number, language: Language): string {
  const copy = I18N[language];
  const bounded = Math.min(Math.max(0, stepIndex), BEFAST_DOMAINS.length - 1);
  const domain = BEFAST_DOMAINS[bounded] ?? 'balance';
  const stepText = copy.wizard.stepIndicator
    .replace('{current}', String(bounded + 1))
    .replace('{total}', String(BEFAST_DOMAINS.length));
  return copy.wizard.stepAnnouncement
    .replace('{step}', stepText)
    .replace('{title}', copy.befast[domain].title);
}

/**
 * Root Prana 108 application shell pairing the 7.5s every-launch ECG-to-Heart
 * showcase with the from-scratch Daylight Clinical / Matte Graphite UI shell,
 * floating capsule dock, Privacy/Law/OTP sheets, and BE-FAST triage flows.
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

  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<AppView>(initialShortcut.view);
  const [previewLabel, setPreviewLabel] = useState<string | null>(
    initialShortcut.previewTag,
  );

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

  // Hold-3s emergency pre-alert & 10s retract safety window
  const [preAlertActive, setPreAlertActive] = useState<boolean>(false);
  const [retractSecondsLeft, setRetractSecondsLeft] = useState<number | null>(
    null,
  );

  // Existing BE-FAST triage state preserved behind new shell
  const [responses, setResponses] = useState<BefastResponses>({
    ...DEFAULT_BEFAST_RESPONSES,
  });
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [outcome, setOutcome] = useState<TriageOutcome | null>(null);
  const [triageEpisodeId, setTriageEpisodeId] = useState<number>(1);
  const [topHospital, setTopHospital] = useState<RankedHospital | undefined>(
    undefined,
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [wizardFocusTrigger, setWizardFocusTrigger] = useState<number>(0);

  const escalateHeadingRef = useRef<HTMLHeadingElement>(null);
  const monitorHeadingRef = useRef<HTMLHeadingElement>(null);

  const copy = I18N[language];
  const pranaCopy = PRANA_COPY[language];
  const { startTransition } = useViewTransition(reducedMotion);

  const pwa = usePwaLifecycle(!showIntro && activeView !== 'home', !showIntro);
  // Keep screen awake during active triage, escalation, ER navigation, or passport display
  useWakeLock(!showIntro && activeView !== 'home');

  const activeCityId = getLastCityId() ?? 'pune';
  const activeCity = getCityById(activeCityId);
  const activeCityLabel = activeCity
    ? getLocalizedCityName(activeCity, language)
    : 'Pune';
  const isOfflineVerified =
    (typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      navigator.serviceWorker.controller !== null) ||
    (activeCity?.hasHospitalData ?? true);

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.title = pranaCopy.brandTitle;
    } catch {
      // Ignore DOM metadata update failures in restricted environments.
    }
  }, [language, pranaCopy.brandTitle]);

  useEffect(() => {
    if (outcome?.severity === 'EMERGENCY_ESCALATE') {
      escalateHeadingRef.current?.focus({ preventScroll: true });
    } else if (outcome?.severity === 'LOW_SUSPICION_MONITOR') {
      monitorHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [outcome]);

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
  }, []);

  const handleHoldTriggered = useCallback(() => {
    setPreAlertActive(true);
    setRetractSecondsLeft(10);
    setLiveAnnouncement(pranaCopy.home.dispatchedBanner);
  }, [pranaCopy.home.dispatchedBanner]);

  const handleRetractPreAlert = useCallback(() => {
    setPreAlertActive(false);
    setRetractSecondsLeft(null);
  }, []);

  const handleSelectCategory = useCallback(
    (category: EmergencyCategory) => {
      startTransition(() => {
        if (category === 'neuro') {
          setOutcome(null);
          setActiveView('triage');
          setWizardFocusTrigger((prev) => prev + 1);
          setLiveAnnouncement(
            formatStepAnnouncement(currentStepIndex, language),
          );
          return;
        }
        setPreviewLabel(pranaCopy.home.categories[category].subtitle);
        setActiveView('preview');
      });
    },
    [currentStepIndex, language, pranaCopy.home.categories, startTransition],
  );

  const handleCprBypass = useCallback(() => {
    startTransition(() => {
      setPreviewLabel(pranaCopy.home.cprBypassCta);
      setActiveView('preview');
    });
  }, [pranaCopy.home.cprBypassCta, startTransition]);

  const handleSymptomSubmit = useCallback(
    (query: string) => {
      startTransition(() => {
        setPreviewLabel(query || pranaCopy.previewNotice.symptomStubTitle);
        setActiveView('preview');
      });
    },
    [pranaCopy.previewNotice.symptomStubTitle, startTransition],
  );

  const handleWizardStepChange = (nextStepIndex: number) => {
    startTransition(() => {
      setCurrentStepIndex(nextStepIndex);
      setLiveAnnouncement(formatStepAnnouncement(nextStepIndex, language));
    });
  };

  const handleOutcome = (nextOutcome: TriageOutcome) => {
    startTransition(() => {
      setOutcome(nextOutcome);
      setActiveView(
        nextOutcome.severity === 'EMERGENCY_ESCALATE'
          ? 'escalation'
          : 'monitor',
      );
      if (nextOutcome.severity === 'EMERGENCY_ESCALATE') {
        vibrateEscalation(hapticsEnabled);
      }
    });
    setLiveAnnouncement(
      nextOutcome.severity === 'EMERGENCY_ESCALATE'
        ? copy.handoff.escalateTitle
        : copy.handoff.monitorTitle,
    );
  };

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleStartOver = useCallback(() => {
    stopSpeech();
    startTransition(() => {
      setShowIntro(false);
      setResponses({ ...DEFAULT_BEFAST_RESPONSES });
      setCurrentStepIndex(0);
      setOutcome(null);
      setTriageEpisodeId((prev) => prev + 1);
      setTopHospital(undefined);
      setActiveView('triage');
      setWizardFocusTrigger((prev) => prev + 1);
      setLiveAnnouncement(formatStepAnnouncement(0, language));
    });
  }, [language, startTransition]);

  const handleBackHome = useCallback(() => {
    stopSpeech();
    startTransition(() => {
      setActiveView('home');
    });
  }, [startTransition]);

  const handleWipeComplete = useCallback(() => {
    setMedicalProfile(loadMedicalProfile());
    setCallerSession(DEFAULT_CALLER_SESSION);
    setTrainingDemoMode(false);
    setVoiceCoachDefault(false);
  }, []);

  const activeDockTab: ActiveDockTab =
    activeView === 'passport'
      ? 'passport'
      : activeView === 'ers'
        ? 'ers'
        : activeView === 'triage'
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
                  onSelectCategory={handleSelectCategory}
                  onSymptomSubmit={handleSymptomSubmit}
                />
              )}

              {activeView === 'triage' && (
                <BefastWizard
                  language={language}
                  responses={responses}
                  currentStepIndex={currentStepIndex}
                  hapticsEnabled={hapticsEnabled}
                  focusTrigger={wizardFocusTrigger}
                  onUpdateResponses={setResponses}
                  onStepChange={handleWizardStepChange}
                  onOutcome={handleOutcome}
                />
              )}

              {activeView === 'ers' && (
                <HospitalFinder
                  language={language}
                  onTopHospitalChange={setTopHospital}
                />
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
                        nearestHospital={topHospital}
                        onAnnounce={setLiveAnnouncement}
                      />
                    </Suspense>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('neuro')}
                      className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[17px] font-bold text-[var(--bg-surface)] cursor-pointer"
                    >
                      {pranaCopy.previewNotice.startBefastCta}
                    </button>
                  )}
                </section>
              )}

              {activeView === 'preview' && (
                <section
                  aria-labelledby="preview-stub-heading"
                  className="clinical-card p-5 flex flex-col gap-4"
                >
                  <span className="self-start rounded-full bg-[var(--tint-teal-bg)] px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-[var(--tint-teal-fg)]">
                    {pranaCopy.previewNotice.comingNextBadge}
                  </span>
                  <h1
                    id="preview-stub-heading"
                    className="m-0 text-[24px] font-extrabold text-[var(--text-primary)]"
                  >
                    {previewLabel ?? pranaCopy.previewNotice.symptomStubTitle}
                  </h1>
                  <p className="m-0 text-[16px] leading-relaxed text-[var(--text-secondary)]">
                    {pranaCopy.previewNotice.symptomStubBody}
                  </p>
                  <div className="flex flex-col gap-3 pt-1">
                    <a
                      href={AMBULANCE_TEL_URI}
                      className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[18px] font-bold text-white no-underline"
                    >
                      <PhoneCall className="h-5 w-5" aria-hidden="true" />
                      <span>{copy.call108Cta}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('neuro')}
                      className="w-full min-h-[52px] inline-flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-[17px] font-bold text-[var(--text-primary)] cursor-pointer"
                    >
                      {pranaCopy.previewNotice.startBefastCta}
                    </button>
                  </div>
                </section>
              )}

              {activeView === 'escalation' &&
                outcome?.severity === 'EMERGENCY_ESCALATE' && (
                  <section
                    aria-labelledby="escalate-screen-heading"
                    className="w-full flex flex-col gap-5"
                  >
                    <EscalationHero
                      language={language}
                      outcome={outcome}
                      headingRef={escalateHeadingRef}
                    />

                    <div className="flex flex-wrap gap-3">
                      <a
                        href="#hospital-finder-heading"
                        className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[17px] font-bold text-[var(--text-primary)] no-underline shadow-[var(--shadow-card)]"
                      >
                        <MapPin
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.escalation.jumpHospitals}</span>
                      </a>
                      <a
                        href="#stroke-passport-heading"
                        className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--tint-teal-bg)] px-3 py-2 text-[17px] font-bold text-[var(--tint-teal-fg)] no-underline shadow-[var(--shadow-card)]"
                      >
                        <QrCode
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{copy.escalation.jumpPassport}</span>
                      </a>
                    </div>

                    <HospitalFinder
                      language={language}
                      onTopHospitalChange={setTopHospital}
                    />

                    <Suspense
                      fallback={
                        <div
                          aria-hidden="true"
                          className="min-h-[360px] w-full rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 animate-pulse motion-reduce:animate-none"
                        />
                      }
                    >
                      <LazyStrokePassportCard
                        key={triageEpisodeId}
                        language={language}
                        outcome={outcome}
                        nearestHospital={topHospital}
                        onAnnounce={setLiveAnnouncement}
                      />
                    </Suspense>

                    <button
                      type="button"
                      onClick={handleStartOver}
                      className="w-full min-h-[54px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3 text-[18px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] cursor-pointer"
                    >
                      <RotateCcw
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{copy.handoff.startOverCta}</span>
                    </button>
                  </section>
                )}

              {activeView === 'monitor' &&
                outcome?.severity === 'LOW_SUSPICION_MONITOR' && (
                  <MonitorView
                    language={language}
                    outcome={outcome}
                    headingRef={monitorHeadingRef}
                    onStartOver={handleStartOver}
                  />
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
