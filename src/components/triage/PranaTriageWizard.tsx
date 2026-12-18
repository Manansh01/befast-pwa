import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Baby,
  Check,
  HelpCircle,
  PhoneCall,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { TRIAGE_UI_COPY } from '../../data/triageContent';
import { evaluatePCDM } from '../../lib/pcdm';
import type {
  AgeGroup,
  ClinicalTriageVector,
  CoachMode,
  EmergencyCategory,
  PCDMInput,
  SignAnswer,
  TriState,
} from '../../types/emergency';
import type { Language } from '../../types/stroke';
import { vibrateTap } from '../../utils/haptics';
import { speakPrompt, stopSpeech } from '../../utils/tts';

export interface PranaTriageWizardProps {
  category: EmergencyCategory;
  language: Language;
  ageGroup: AgeGroup;
  isAloneCaller: boolean;
  lkwElapsedMin: number | null;
  onBloodThinners: TriState;
  voiceCoachEnabled: boolean;
  hapticsEnabled: boolean;
  focusTrigger: number;
  initialPreFill?: Partial<Record<string, SignAnswer>> | undefined;
  onChangeAgeGroup: (next: AgeGroup) => void;
  onChangeAlone: (alone: boolean) => void;
  onChangeLkw: (minutes: number | null) => void;
  onChangeThinners: (next: TriState) => void;
  onToggleVoice: () => void;
  onInstantCoach: (
    coach: Exclude<CoachMode, 'none'>,
    vector: ClinicalTriageVector,
    signs: Record<string, SignAnswer>,
  ) => void;
  onComplete: (
    vector: ClinicalTriageVector,
    signs: Record<string, SignAnswer>,
  ) => void;
}

function buildPcdmInput(
  category: EmergencyCategory,
  ageGroup: AgeGroup,
  isAloneCaller: boolean,
  lkwElapsedMin: number | null,
  onBloodThinners: TriState,
  signs: Record<string, SignAnswer>,
): PCDMInput {
  const s = (k: string): SignAnswer => signs[k] ?? 'unanswered';

  if (category === 'neuro') {
    const resp = s('droppedResponsiveness');
    return {
      category: 'neuro',
      ageGroup,
      isAloneCaller,
      lkwElapsedMin,
      onBloodThinners,
      neuro: {
        balance: s('balance'),
        eyes: s('eyes'),
        face: s('face'),
        arm: s('arm'),
        speech: s('speech'),
        droppedResponsiveness: resp,
        absentOrAgonalBreathing: resp === 'yes' ? 'unsure' : 'no',
        worstHeadacheNeckStiff: s('worstHeadacheNeckStiff'),
        lvoGazeOrSevereMotor: s('lvoGazeOrSevereMotor'),
        activeSeizure: s('activeSeizure'),
        suspectedHypoglycemia: s('suspectedHypoglycemia'),
      },
    };
  }

  if (category === 'cardiac') {
    return {
      category: 'cardiac',
      ageGroup,
      isAloneCaller,
      lkwElapsedMin,
      onBloodThinners,
      cardiac: {
        unresponsiveNotBreathing: s('unresponsiveNotBreathing'),
        chestPainPressure: s('chestPainPressure'),
        coldSweatNauseaFaint: s('coldSweatNauseaFaint'),
        acuteBreathlessnessAtRest: s('acuteBreathlessnessAtRest'),
        shockPaleClammy: s('shockPaleClammy'),
      },
    };
  }

  if (category === 'airway') {
    return {
      category: 'airway',
      ageGroup,
      isAloneCaller,
      lkwElapsedMin,
      onBloodThinners,
      airway: {
        unresponsiveNotBreathing: s('unresponsiveNotBreathing'),
        silentChoking: s('silentChoking'),
        forcefulCoughing: s('forcefulCoughing'),
        anaphylaxisAirwaySwelling: s('anaphylaxisAirwaySwelling'),
        cyanosisOrNoSentences: s('cyanosisOrNoSentences'),
        drowningOrSmoke: s('drowningOrSmoke'),
      },
    };
  }

  return {
    category: 'trauma',
    ageGroup,
    isAloneCaller,
    lkwElapsedMin,
    onBloodThinners,
    trauma: {
      unresponsiveNotBreathing: s('unresponsiveNotBreathing'),
      massiveArterialBleed: s('massiveArterialBleed'),
      cSpineOrHighEnergy: s('cSpineOrHighEnergy'),
      penetratingOrImpaled: s('penetratingOrImpaled'),
      severeHeadInjury: s('severeHeadInjury'),
      majorBurns: s('majorBurns'),
      snakebite: s('snakebite'),
    },
  };
}

/**
 * Single-question tactile triage wizard across neuro, cardiac, airway, and trauma.
 * Computes live STOP guardrails via PCDM and short-circuits immediately into
 * CPR, Choking, or Bleeding coaches when life-threat triggers fire.
 */
export function PranaTriageWizard({
  category,
  language,
  ageGroup,
  isAloneCaller,
  lkwElapsedMin,
  onBloodThinners,
  voiceCoachEnabled,
  hapticsEnabled,
  focusTrigger,
  initialPreFill,
  onChangeAgeGroup,
  onChangeAlone,
  onChangeLkw,
  onChangeThinners,
  onToggleVoice,
  onInstantCoach,
  onComplete,
}: PranaTriageWizardProps) {
  const ui = TRIAGE_UI_COPY[language];
  const commonCopy = I18N[language];
  const steps = ui.stepsByCategory[category];
  const catHeader = ui.categoryHeaders[category];

  const [signs, setSigns] = useState<Record<string, SignAnswer>>(() => {
    const init: Record<string, SignAnswer> = {};
    if (initialPreFill) {
      for (const [key, val] of Object.entries(initialPreFill)) {
        if (val !== undefined) {
          init[key] = val;
        }
      }
    }
    for (const step of steps) {
      init[step.signKey] = init[step.signKey] ?? 'unanswered';
    }
    return init;
  });

  const [stepIndex, setStepIndex] = useState<number>(() => {
    const firstPending = steps.findIndex(
      (s) => (initialPreFill?.[s.signKey] ?? 'unanswered') === 'unanswered',
    );
    return firstPending >= 0 ? firstPending : 0;
  });

  const [isSpeaking, setIsSpeaking] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const boundedIndex = Math.min(Math.max(0, stepIndex), steps.length - 1);
  const currentStep = steps[boundedIndex] ?? steps[0];

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [boundedIndex, focusTrigger]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const liveVector = useMemo(
    () =>
      evaluatePCDM(
        buildPcdmInput(
          category,
          ageGroup,
          isAloneCaller,
          lkwElapsedMin,
          onBloodThinners,
          signs,
        ),
      ),
    [ageGroup, category, isAloneCaller, lkwElapsedMin, onBloodThinners, signs],
  );

  const triggerStepSpeech = useCallback(
    (stepTitle: string, stepPrompt: string) => {
      speakPrompt(`${stepTitle}. ${stepPrompt}`, language, setIsSpeaking);
    },
    [language],
  );

  const handleSpeakTap = () => {
    if (!currentStep) return;
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    triggerStepSpeech(currentStep.title, currentStep.prompt);
  };

  const handleAnswer = (answer: SignAnswer) => {
    if (!currentStep) return;
    vibrateTap(hapticsEnabled);
    const nextSigns = { ...signs, [currentStep.signKey]: answer };
    setSigns(nextSigns);

    const nextVector = evaluatePCDM(
      buildPcdmInput(
        category,
        ageGroup,
        isAloneCaller,
        lkwElapsedMin,
        onBloodThinners,
        nextSigns,
      ),
    );

    // Immediate life-threat short-circuit to Live Coach (zero extra clicks)
    if (
      answer === 'yes' &&
      (currentStep.signKey === 'unresponsiveNotBreathing' ||
        currentStep.signKey === 'droppedResponsiveness' ||
        currentStep.signKey === 'silentChoking' ||
        currentStep.signKey === 'massiveArterialBleed') &&
      nextVector.coachMode !== 'none'
    ) {
      stopSpeech();
      onInstantCoach(nextVector.coachMode, nextVector, nextSigns);
      return;
    }

    if (boundedIndex < steps.length - 1) {
      const nextStep = steps[boundedIndex + 1];
      setStepIndex(boundedIndex + 1);
      if (voiceCoachEnabled && nextStep) {
        triggerStepSpeech(nextStep.title, nextStep.prompt);
      }
    } else {
      stopSpeech();
      onComplete(nextVector, nextSigns);
    }
  };

  const handleBack = () => {
    if (boundedIndex > 0) {
      vibrateTap(hapticsEnabled);
      setStepIndex(boundedIndex - 1);
    }
  };

  const handleLaunchInstantCpr = () => {
    stopSpeech();
    const forcedSigns = { ...signs, unresponsiveNotBreathing: 'yes' as const };
    const vector = evaluatePCDM({
      category: 'cardiac',
      ageGroup,
      isAloneCaller,
      lkwElapsedMin,
      onBloodThinners,
      cardiac: {
        unresponsiveNotBreathing: 'yes',
        chestPainPressure: 'unanswered',
        coldSweatNauseaFaint: 'unanswered',
        acuteBreathlessnessAtRest: 'unanswered',
        shockPaleClammy: 'unanswered',
      },
    });
    const mode = ageGroup === 'infant_under_1' ? 'cpr_infant' : 'cpr_adult';
    onInstantCoach(mode, vector, forcedSigns);
  };

  const currentAnswer = currentStep
    ? (signs[currentStep.signKey] ?? 'unanswered')
    : 'unanswered';
  const progressPct = Math.round(((boundedIndex + 1) / steps.length) * 100);

  return (
    <section
      aria-labelledby="prana-wizard-step-title"
      className="animate-step-enter w-full flex flex-col gap-3.5"
    >
      {/* Top Category Strip + Instant CPR Bypass + Context Grid */}
      <div className="clinical-card p-3 flex flex-col gap-2.5">
        <div className="flex flex-col gap-0.5">
          <h1 className="m-0 text-[18px] font-extrabold tracking-tight text-[var(--text-primary)]">
            {catHeader.title}
          </h1>
          <p className="m-0 text-[13px] text-[var(--text-secondary)]">
            {catHeader.subtitle}
          </p>
        </div>

        {/* Interactive Crisis Context Pills (min 48px touch target, strict 12px gaps) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              onChangeAgeGroup(
                ageGroup === 'adult_child' ? 'infant_under_1' : 'adult_child',
              )
            }
            aria-pressed={ageGroup === 'infant_under_1'}
            className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 text-[13px] font-bold cursor-pointer ${
              ageGroup === 'infant_under_1'
                ? 'border-[var(--accent-amber)] bg-[var(--color-unsure-soft)] text-[var(--color-unsure-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Baby className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {ageGroup === 'infant_under_1'
                ? ui.contextBar.infantUnder1
                : ui.contextBar.adultChild}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeAlone(!isAloneCaller)}
            aria-pressed={isAloneCaller}
            className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 text-[13px] font-bold cursor-pointer ${
              isAloneCaller
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isAloneCaller
                ? ui.contextBar.aloneMode
                : ui.contextBar.withPatient}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleVoice();
              if (!voiceCoachEnabled && currentStep) {
                triggerStepSpeech(currentStep.title, currentStep.prompt);
              } else {
                stopSpeech();
                setIsSpeaking(false);
              }
            }}
            aria-pressed={voiceCoachEnabled}
            className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 text-[13px] font-bold cursor-pointer ${
              voiceCoachEnabled
                ? 'border-[var(--accent-emerald)] bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            {voiceCoachEnabled ? (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {voiceCoachEnabled
                ? ui.contextBar.voiceOn
                : ui.contextBar.voiceOff}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLaunchInstantCpr}
            className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] px-2.5 py-2 text-[13px] font-bold text-[var(--color-emergency-text)] cursor-pointer"
          >
            <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.contextBar.skipToCpr}</span>
          </button>
        </div>
      </div>

      {/* Single-Question Clinical Card */}
      {currentStep && (
        <div className="clinical-card p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1 flex-1">
              <span className="font-mono-telemetry text-[13px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {ui.wizardNav.stepOf
                  .replace('{current}', String(boundedIndex + 1))
                  .replace('{total}', String(steps.length))}
              </span>
              <div
                aria-hidden="true"
                className="h-2 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent-crimson)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSpeakTap}
              aria-label={
                isSpeaking
                  ? commonCopy.wizard.stopListeningCta
                  : commonCopy.wizard.listenCta
              }
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[var(--text-primary)] cursor-pointer"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <h2
              id="prana-wizard-step-title"
              ref={headingRef}
              tabIndex={-1}
              className="m-0 text-[22px] font-extrabold leading-tight text-[var(--text-primary)] focus:outline-none"
            >
              {currentStep.title}
            </h2>
            <p className="m-0 text-[20px] font-bold leading-snug text-[var(--text-primary)]">
              {currentStep.prompt}
            </p>
            {currentStep.helper && (
              <p className="m-0 text-[15px] font-medium leading-snug text-[var(--text-secondary)]">
                {currentStep.helper}
              </p>
            )}
          </div>

          {/* Tactile Answer Trio (>= 56px tall, >= 12px gaps) */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              aria-pressed={currentAnswer === 'yes'}
              onClick={() => handleAnswer('yes')}
              className={`w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-2xl border px-5 py-3 text-[19px] font-extrabold cursor-pointer transition-transform active:scale-[0.985] ${
                currentAnswer === 'yes'
                  ? 'border-[var(--accent-crimson)] bg-[var(--accent-crimson)] text-white'
                  : 'border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] text-[var(--color-emergency-text)]'
              }`}
            >
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{commonCopy.answers.yes}</span>
            </button>

            <button
              type="button"
              aria-pressed={currentAnswer === 'unsure'}
              onClick={() => handleAnswer('unsure')}
              className={`w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-2xl border px-5 py-3 text-[19px] font-extrabold cursor-pointer transition-transform active:scale-[0.985] ${
                currentAnswer === 'unsure'
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white'
                  : 'border-[var(--accent-amber)]/45 bg-[var(--color-unsure-soft)] text-[var(--color-unsure-text)]'
              }`}
            >
              <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{commonCopy.answers.unsure}</span>
            </button>

            <button
              type="button"
              aria-pressed={currentAnswer === 'no'}
              onClick={() => handleAnswer('no')}
              className={`w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 rounded-2xl border px-5 py-3 text-[19px] font-extrabold cursor-pointer transition-transform active:scale-[0.985] ${
                currentAnswer === 'no'
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
              }`}
            >
              {currentAnswer === 'no' ? (
                <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <span>{commonCopy.answers.no}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleBack}
              disabled={boundedIndex === 0}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-[16px] font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{ui.wizardNav.back}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onComplete(liveVector, signs);
              }}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--text-primary)] px-4 py-2 text-[16px] font-bold text-[var(--bg-surface)] cursor-pointer"
            >
              <span>{ui.wizardNav.finish}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Onset (LKW) & Blood Thinner Pills */}
      <div className="clinical-card p-3.5 flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {ui.contextBar.lkwLabel}
          </span>
          <div className="flex flex-wrap gap-3">
            {ui.lkwPresets.map((preset) => {
              const selected = lkwElapsedMin === preset.minutes;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChangeLkw(preset.minutes)}
                  className={`min-h-[48px] rounded-2xl border px-3 py-2 text-[14px] font-bold cursor-pointer ${
                    selected
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="group"
          aria-label={ui.contextBar.thinnersLabel}
          className="flex flex-col gap-2"
        >
          <span className="text-[13px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {ui.contextBar.thinnersLabel}
          </span>
          <div className="flex flex-wrap gap-3">
            {(
              [
                ['yes', ui.contextBar.thinnersYes],
                ['no', ui.contextBar.thinnersNo],
                ['unknown', ui.contextBar.thinnersUnknown],
              ] as const
            ).map(([val, label]) => {
              const selected = onBloodThinners === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${ui.contextBar.thinnersLabel} ${label}`}
                  onClick={() => onChangeThinners(val)}
                  className={`min-h-[48px] min-w-[64px] flex-1 rounded-2xl border px-3 py-2 text-[14px] font-bold cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-crimson)] bg-[var(--tint-crimson-bg)] text-[var(--color-emergency-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live STOP — DO NOT Clinical Guardrail Strip */}
      {liveVector.stopWarnings.length > 0 && (
        <div
          role="note"
          className="rounded-2xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] p-3.5 flex flex-col gap-2"
        >
          <p className="m-0 flex items-center gap-2 text-[14px] font-extrabold uppercase tracking-wider text-[var(--color-emergency-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.wizardNav.stopDoNotHeading}</span>
          </p>
          <ul className="m-0 pl-5 flex flex-col gap-1.5 text-[15px] font-semibold text-[var(--text-primary)]">
            {liveVector.stopWarnings.slice(0, 3).map((warn) => (
              <li key={warn}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Subtle Good Samaritan reassurance strictly on Trauma */}
      {category === 'trauma' && (
        <div className="rounded-2xl border border-[var(--accent-emerald)]/35 bg-[var(--tint-teal-bg)] p-3 flex items-start gap-2.5 text-[14px] font-semibold text-[var(--tint-teal-fg)]">
          <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{ui.wizardNav.goodSamaritanLine}</span>
        </div>
      )}

      {/* Unobstructed 108 Action (Invariant I3) */}
      <a
        href={AMBULANCE_TEL_URI}
        className="w-full min-h-[54px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[19px] font-bold text-white no-underline shadow-[var(--shadow-card)]"
      >
        <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{commonCopy.call108Cta}</span>
      </a>
    </section>
  );
}
