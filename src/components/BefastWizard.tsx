import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { TIMINGS_MS } from '../constants/app';
import { I18N } from '../data/i18n';
import {
  BEFAST_DOMAINS,
  evaluateBefast,
  type TriageOutcome,
} from '../engine/triageEngine';
import type { BefastAnswer, BefastResponses, Language } from '../types/stroke';
import { vibrateTap } from '../utils/haptics';
import {
  speakPrompt,
  stopSpeech,
  waitForTtsResolution,
  type TtsActualLanguage,
  type TtsVoiceResolution,
} from '../utils/tts';
import { BefastProgressBar } from './wizard/BefastProgressBar';
import { AnswerIcon, DomainIllustration } from './wizard/WizardDomainArtwork';

interface BefastWizardProps {
  language: Language;
  responses: BefastResponses;
  currentStepIndex: number;
  hapticsEnabled?: boolean;
  onUpdateResponses: (nextResponses: BefastResponses) => void;
  onStepChange: (nextStepIndex: number) => void;
  onOutcome: (outcome: TriageOutcome) => void;
}

/**
 * Interactive 5-step BE-FAST questionnaire with tap-only TTS narration,
 * heading focus management on transitions, and conservative completion routing.
 */
export function BefastWizard({
  language,
  responses,
  currentStepIndex,
  hapticsEnabled = true,
  onUpdateResponses,
  onStepChange,
  onOutcome,
}: BefastWizardProps) {
  const safeStepIndex = Math.min(
    Math.max(0, currentStepIndex),
    BEFAST_DOMAINS.length - 1,
  );
  const activeStepKey = `${language}:${safeStepIndex}`;

  const [speakingStepKey, setSpeakingStepKey] = useState<string | null>(null);
  const [ttsResolution, setTtsResolution] = useState<TtsVoiceResolution | null>(
    null,
  );
  const [playedFallback, setPlayedFallback] = useState<{
    forLang: Language;
    actualLang: TtsActualLanguage | null;
  } | null>(null);

  const isSpeaking = speakingStepKey === activeStepKey;
  const playedFallbackLang =
    playedFallback?.forLang === language ? playedFallback.actualLang : null;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevStepRef = useRef<number>(safeStepIndex);
  const cancelPendingSpeakRef = useRef<(() => void) | null>(null);

  const currentDomain = BEFAST_DOMAINS[safeStepIndex] ?? 'balance';
  const copy = I18N[language];
  const domainCopy = copy.befast[currentDomain];

  const stepLabel = copy.wizard.stepIndicator
    .replace('{current}', String(safeStepIndex + 1))
    .replace('{total}', String(BEFAST_DOMAINS.length));

  const isListenDisabled =
    ttsResolution?.status === 'unsupported' ||
    ttsResolution?.status === 'no_voices';

  useEffect(() => {
    if (prevStepRef.current === safeStepIndex) {
      return;
    }
    prevStepRef.current = safeStepIndex;
    headingRef.current?.focus({ preventScroll: true });
  }, [safeStepIndex]);

  useEffect(() => {
    cancelPendingSpeakRef.current?.();
    cancelPendingSpeakRef.current = null;
    stopSpeech();
  }, [safeStepIndex]);

  useEffect(() => {
    let isDisposed = false;
    cancelPendingSpeakRef.current?.();
    cancelPendingSpeakRef.current = null;
    stopSpeech();

    const pending = waitForTtsResolution(language, TIMINGS_MS.ttsVoicesWaitCap);
    void pending.promise.then((resolution) => {
      if (!isDisposed) {
        setTtsResolution(resolution);
      }
    });

    return () => {
      isDisposed = true;
      pending.cancel();
      cancelPendingSpeakRef.current?.();
      cancelPendingSpeakRef.current = null;
      stopSpeech();
    };
  }, [language]);

  const handleListenTap = () => {
    if (isListenDisabled) {
      return;
    }
    if (isSpeaking) {
      cancelPendingSpeakRef.current?.();
      cancelPendingSpeakRef.current = null;
      stopSpeech();
      setSpeakingStepKey(null);
      return;
    }

    const spokenText = `${domainCopy.title}. ${domainCopy.instruction}`;
    const stepKeyAtTap = activeStepKey;
    cancelPendingSpeakRef.current?.();
    cancelPendingSpeakRef.current = speakPrompt(
      spokenText,
      language,
      (speaking) => setSpeakingStepKey(speaking ? stepKeyAtTap : null),
      (resolution) => {
        setTtsResolution(resolution);
        if (resolution.status === 'ready' && resolution.isFallback) {
          setPlayedFallback({
            forLang: language,
            actualLang: resolution.actualLang,
          });
        } else {
          setPlayedFallback(null);
        }
      },
    );
  };

  const handleAnswer = (answer: Exclude<BefastAnswer, 'unanswered'>) => {
    vibrateTap(hapticsEnabled);
    cancelPendingSpeakRef.current?.();
    cancelPendingSpeakRef.current = null;
    stopSpeech();
    setSpeakingStepKey(null);

    const nextResponses: BefastResponses = {
      ...responses,
      [currentDomain]: answer,
    };
    onUpdateResponses(nextResponses);

    if (safeStepIndex >= BEFAST_DOMAINS.length - 1) {
      onOutcome(evaluateBefast(nextResponses));
      return;
    }
    onStepChange(safeStepIndex + 1);
  };

  const handleBack = () => {
    if (safeStepIndex <= 0) {
      return;
    }
    cancelPendingSpeakRef.current?.();
    cancelPendingSpeakRef.current = null;
    stopSpeech();
    setSpeakingStepKey(null);
    onStepChange(safeStepIndex - 1);
  };

  let ttsStatusNote: string | null = null;
  if (isListenDisabled) {
    ttsStatusNote = copy.wizard.ttsUnavailableNote;
  } else if (playedFallbackLang !== null && playedFallbackLang !== language) {
    ttsStatusNote = copy.wizard.ttsFallbackNote.replace(
      '{voiceLang}',
      copy.wizard.voiceLanguageNames[playedFallbackLang],
    );
  }

  return (
    <section
      aria-labelledby="befast-step-heading"
      className="w-full flex flex-col gap-2"
    >
      <p className="text-[20px] font-bold leading-tight text-[var(--color-text-muted)] m-0">
        {copy.appTitle}
      </p>

      <BefastProgressBar language={language} currentStepIndex={safeStepIndex} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[20px] font-bold text-[var(--color-text)] min-w-0">
          {stepLabel}
        </span>

        <button
          type="button"
          onClick={handleListenTap}
          aria-pressed={isSpeaking}
          aria-disabled={isListenDisabled ? 'true' : undefined}
          aria-describedby={ttsStatusNote ? 'tts-status-note' : undefined}
          className={`min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-semibold text-[var(--color-text)] shadow-[var(--shadow-card)] break-words focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
            isListenDisabled
              ? 'opacity-60 cursor-not-allowed'
              : 'cursor-pointer active:bg-[var(--color-surface-muted)]'
          }`}
        >
          {isSpeaking ? (
            <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {isSpeaking ? copy.wizard.stopListeningCta : copy.wizard.listenCta}
          </span>
        </button>
      </div>

      {ttsStatusNote && (
        <p
          id="tts-status-note"
          className="text-[20px] font-medium leading-snug text-[var(--color-text)] m-0 break-words"
        >
          {ttsStatusNote}
        </p>
      )}

      <article
        key={safeStepIndex}
        className="animate-step-enter rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-3 flex flex-col gap-2"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="h-10 w-10 shrink-0 rounded-xl bg-[var(--color-emergency-soft)] border border-[var(--color-emergency)] text-[var(--color-emergency-text)] text-[22px] font-bold inline-flex items-center justify-center"
          >
            {domainCopy.letter}
          </span>
          <DomainIllustration domain={currentDomain} />
          <h1
            id="befast-step-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-[22px] font-bold leading-tight text-[var(--color-text)] m-0 min-w-0 break-words focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            {domainCopy.title}
          </h1>
        </div>

        <p className="text-[20px] font-medium leading-snug text-[var(--color-text)] m-0 break-words">
          {domainCopy.instruction}
        </p>
      </article>

      <div className="flex flex-col gap-3 pt-0.5">
        <button
          type="button"
          onClick={() => handleAnswer('yes')}
          className="w-full min-h-[52px] min-w-[48px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--color-emergency)] px-4 py-2.5 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] shadow-[var(--shadow-card)] cursor-pointer break-words transition-transform active:scale-[0.99] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <AnswerIcon kind="yes" />
          <span>{copy.answers.yes}</span>
        </button>

        <button
          type="button"
          onClick={() => handleAnswer('unsure')}
          className="w-full min-h-[52px] min-w-[48px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[var(--color-unsure)] px-4 py-2.5 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] shadow-[var(--shadow-card)] cursor-pointer break-words transition-transform active:scale-[0.99] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <AnswerIcon kind="unsure" />
          <span>{copy.answers.unsure}</span>
        </button>

        <button
          type="button"
          onClick={() => handleAnswer('no')}
          className="w-full min-h-[52px] min-w-[48px] inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-[22px] font-bold leading-tight text-[var(--color-text)] shadow-[var(--shadow-card)] cursor-pointer break-words transition-transform active:scale-[0.99] active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <AnswerIcon kind="no" />
          <span>{copy.answers.no}</span>
        </button>
      </div>

      {safeStepIndex > 0 && (
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.wizard.backCta}</span>
          </button>
        </div>
      )}
    </section>
  );
}
