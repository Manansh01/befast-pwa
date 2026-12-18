import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  PhoneCall,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { M4_COPY } from '../../data/m4Copy';
import { TRIAGE_UI_COPY } from '../../data/triageContent';
import { evaluateCMPSFL } from '../../engine/cmp-sfl';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { fetchOnlineSymptomPrior } from '../../services/triageAssistClient';
import type {
  AgeGroup,
  ClarifierAnswer,
  CoachMode,
  EmergencyCategory,
  SymptomAssistPrior,
  SymptomFusionDecision,
} from '../../types/emergency';
import type { Language } from '../../types/stroke';

export interface SymptomAssistantSheetProps {
  language: Language;
  ageGroup: AgeGroup;
  initialQuery: string;
  onClose: () => void;
  onLaunchCoach: (
    coach: Exclude<CoachMode, 'none'>,
    decision: SymptomFusionDecision,
  ) => void;
  onStartCategoryTriage: (
    category: EmergencyCategory,
    decision: SymptomFusionDecision,
  ) => void;
}

/**
 * Interactive Symptom Assistant bottom sheet driven deterministically offline by
 * Algorithm #3 (CMP-SFL), with monotonic 2.5s server-AI prior fusion, 1-3 tap
 * clarifiers, and immediate CPR/Choking/Bleed life-threat bypasses.
 */
export function SymptomAssistantSheet({
  language,
  ageGroup,
  initialQuery,
  onClose,
  onLaunchCoach,
  onStartCategoryTriage,
}: SymptomAssistantSheetProps) {
  const ui = TRIAGE_UI_COPY[language];
  const copy = ui.symptomAssistant;
  const aiCopy = M4_COPY[language].symptomAi;
  const commonCopy = I18N[language];

  const [queryText, setQueryText] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);
  const [clarifierAnswers, setClarifierAnswers] = useState<
    Partial<Record<string, ClarifierAnswer>>
  >({});
  const [onlinePrior, setOnlinePrior] = useState<SymptomAssistPrior | null>(
    null,
  );
  const [resolvedAiKey, setResolvedAiKey] = useState<string>('');
  const [submitVersion, setSubmitVersion] = useState<number>(0);

  const activeAiKey = `${language}:${submitVersion}:${submittedQuery.trim()}`;
  const isAiChecking =
    submittedQuery.trim().length > 0 &&
    typeof navigator !== 'undefined' &&
    navigator.onLine &&
    isSupabaseConfigured() &&
    resolvedAiKey !== activeAiKey;

  useEffect(() => {
    let cancelled = false;
    const trimmed = submittedQuery.trim();
    if (!trimmed) {
      return () => {
        cancelled = true;
      };
    }

    const requestKey = `${language}:${submitVersion}:${trimmed}`;
    void fetchOnlineSymptomPrior(trimmed, language)
      .then((prior) => {
        if (!cancelled) {
          setOnlinePrior(prior);
          setResolvedAiKey(requestKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedAiKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [language, submitVersion, submittedQuery]);

  const decision = useMemo(
    () =>
      evaluateCMPSFL({
        freeText: submittedQuery,
        language,
        clarifierAnswers,
        onlinePrior,
        ageGroup,
      }),
    [ageGroup, clarifierAnswers, language, onlinePrior, submittedQuery],
  );

  const handleAnalyzeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClarifierAnswers({});
    setOnlinePrior(null);
    setSubmittedQuery(queryText);
    setSubmitVersion((v) => v + 1);
  };

  const handleExamplePick = (example: string) => {
    setQueryText(example);
    setClarifierAnswers({});
    setOnlinePrior(null);
    setSubmittedQuery(example);
    setSubmitVersion((v) => v + 1);
  };

  const handleClarifierTap = (questionId: string, answer: ClarifierAnswer) => {
    setClarifierAnswers((prev) => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const handleReset = () => {
    setQueryText('');
    setSubmittedQuery('');
    setClarifierAnswers({});
    setOnlinePrior(null);
    setSubmitVersion((v) => v + 1);
  };

  const primaryTitle = ui.categoryHeaders[decision.primaryCategory].title;
  const secondaryTitle = decision.secondaryCategory
    ? ui.categoryHeaders[decision.secondaryCategory].title
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="symptom-assistant-heading"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs p-3"
    >
      <div className="clinical-card w-full max-w-md max-h-[90dvh] overflow-y-auto p-4 flex flex-col gap-3.5">
        {/* Top Row: Close & Unobstructed 108 */}
        <div className="flex items-center justify-between gap-3">
          <a
            href={AMBULANCE_TEL_URI}
            className="min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-crimson)] px-4 py-2 text-[14px] font-bold text-white no-underline"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{commonCopy.headerCall108Cta}</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-1">
          <h2
            id="symptom-assistant-heading"
            className="m-0 text-[22px] font-extrabold text-[var(--text-primary)]"
          >
            {copy.title}
          </h2>
          <p className="m-0 text-[14px] text-[var(--text-secondary)]">
            {copy.subtitle}
          </p>
        </div>

        {/* Symptom Input Form */}
        <form onSubmit={handleAnalyzeSubmit} className="flex gap-2">
          <label htmlFor="cmp-symptom-input" className="sr-only">
            {copy.inputLabel}
          </label>
          <input
            id="cmp-symptom-input"
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={copy.inputPlaceholder}
            className="flex-1 min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-2 focus:outline-[var(--accent-crimson)]"
          />
          <button
            type="submit"
            className="min-h-[48px] shrink-0 rounded-2xl bg-[var(--text-primary)] px-4 text-[15px] font-bold text-[var(--bg-surface)] cursor-pointer"
          >
            {copy.analyzeCta}
          </button>
        </form>

        {/* Quick Examples (shown while input is empty so analyzed actions stay above the fold) */}
        {submittedQuery.trim().length === 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {copy.quickExamplesLabel}
            </span>
            <div className="grid grid-cols-2 gap-3">
              {copy.quickExamples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => handleExamplePick(example)}
                  className="min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-left text-[13px] font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Engine Classification Summary */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[var(--tint-teal-fg)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isAiChecking
                  ? aiCopy.checkingLabel
                  : decision.source === 'gemini_fused'
                    ? copy.sourceAiFused
                    : copy.sourceOffline}
              </span>
            </span>
            <span className="font-mono-telemetry text-[12px] font-bold text-[var(--text-secondary)]">
              {Math.round(decision.confidence * 100)}%
            </span>
          </div>

          <p className="m-0 text-[18px] font-extrabold text-[var(--text-primary)]">
            {primaryTitle}
          </p>

          {secondaryTitle && (
            <p className="m-0 text-[13px] font-semibold text-[var(--text-secondary)]">
              {copy.overlapPrefix} {secondaryTitle}
            </p>
          )}

          {decision.detectedFlags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {decision.detectedFlags.map((flag) => (
                <span
                  key={flag}
                  className="rounded-full bg-[var(--tint-crimson-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-emergency-text)]"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}

          {decision.source === 'gemini_fused' &&
            (onlinePrior?.clinicalSummary || onlinePrior?.keyActionNote) && (
              <div className="rounded-xl border border-[var(--accent-emerald)]/35 bg-[var(--tint-teal-bg)] p-2.5 flex flex-col gap-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--tint-teal-fg)]">
                  {aiCopy.insightHeading}
                </span>
                {onlinePrior.clinicalSummary && (
                  <p className="m-0 text-[13px] font-semibold text-[var(--text-primary)] leading-snug">
                    {onlinePrior.clinicalSummary}
                  </p>
                )}
                {onlinePrior.keyActionNote && (
                  <p className="m-0 text-[12px] font-bold text-[var(--color-emergency-text)] leading-snug">
                    {aiCopy.actionNoteLabel}: {onlinePrior.keyActionNote}
                  </p>
                )}
              </div>
            )}
        </div>

        {/* Instant Coach Action (CPR / Choking / Bleeding) */}
        {decision.actionMode === 'LAUNCH_COACH_NOW' &&
          decision.instantCoachOverride !== 'none' && (
            <div className="rounded-2xl border border-[var(--accent-crimson)]/45 bg-[var(--tint-crimson-bg)] p-3.5 flex flex-col gap-3">
              <p className="m-0 flex items-center gap-2 text-[15px] font-extrabold text-[var(--color-emergency-text)]">
                <AlertTriangle
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <span>{copy.coachUrgentHeading}</span>
              </p>
              <button
                type="button"
                onClick={() =>
                  onLaunchCoach(
                    decision.instantCoachOverride as Exclude<CoachMode, 'none'>,
                    decision,
                  )
                }
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-crimson)] px-4 py-3 text-[17px] font-extrabold text-white cursor-pointer"
              >
                <Activity className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{copy.launchCoachNowCta}</span>
              </button>
            </div>
          )}

        {/* 1-3 Tap Binary/Unsure Clarifiers */}
        {decision.actionMode === 'ASK_CLARIFIER' &&
          decision.nextClarifierQuestions.length > 0 && (
            <div className="flex flex-col gap-3">
              {decision.redFlagFallbackTriggered && (
                <p className="m-0 rounded-xl border border-[var(--accent-amber)]/45 bg-[var(--color-unsure-soft)] p-2.5 text-[13px] font-semibold text-[var(--color-unsure-text)]">
                  {copy.fallbackBanner}
                </p>
              )}

              <p className="m-0 text-[14px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.clarifierHeading}
              </p>

              {decision.nextClarifierQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col gap-2.5"
                >
                  <p className="m-0 text-[16px] font-bold text-[var(--text-primary)]">
                    {q.prompt}
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {(
                      [
                        ['yes', commonCopy.answers.yes],
                        ['unsure', commonCopy.answers.unsure],
                        ['no', commonCopy.answers.no],
                      ] as const
                    ).map(([ansVal, ansLabel]) => (
                      <button
                        key={ansVal}
                        type="button"
                        onClick={() => handleClarifierTap(q.id, ansVal)}
                        className="min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
                      >
                        {ansLabel}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* Direct Category Launch OR Conservative Fallback CTA */}
        {(decision.actionMode === 'START_CATEGORY_TRIAGE' ||
          decision.actionMode === 'CONSERVATIVE_ESCALATE') && (
          <div className="flex flex-col gap-3">
            {decision.actionMode === 'CONSERVATIVE_ESCALATE' && (
              <p className="m-0 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] p-3 text-[14px] font-bold text-[var(--color-emergency-text)]">
                {copy.fallbackBanner}
              </p>
            )}
            <button
              type="button"
              onClick={() =>
                onStartCategoryTriage(decision.primaryCategory, decision)
              }
              className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-4 py-3 text-[17px] font-extrabold text-[var(--bg-surface)] cursor-pointer"
            >
              <span>
                {copy.startProtocolCta}: {primaryTitle}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[48px] self-center inline-flex items-center gap-1.5 rounded-xl bg-transparent border-0 px-3 text-[14px] font-bold text-[var(--text-secondary)] cursor-pointer"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.resetCta}</span>
        </button>
      </div>
    </div>
  );
}
