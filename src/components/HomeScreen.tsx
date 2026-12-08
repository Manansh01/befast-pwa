import { memo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Globe, Lock, Plus, ShieldCheck, SunMoon } from 'lucide-react';
import { BrandLogo } from './brand/BrandLogo';
import { I18N } from '../data/i18n';
import type { BefastDomain, Language } from '../types/stroke';

const LANGUAGES: readonly Language[] = ['en', 'hi', 'mr'];
const STEPS = ['check', 'decide', 'act'] as const;
const BEFAST_DOMAINS: readonly BefastDomain[] = [
  'balance',
  'eyes',
  'face',
  'arm',
  'speech',
];

interface HomeCopy {
  headline: string;
  subheadline: string;
  startCheckCta: string;
  toggleThemeLabel: string;
  howItWorks: Record<(typeof STEPS)[number], string>;
  learnSigns: {
    title: string;
    body: string;
  };
  notDiagnosis: string;
  whyTrust: string;
  whyTrustBody: string;
  offline: string;
  private: string;
  languages: string;
}

const HOME_COPY: Record<Language, HomeCopy> = {
  en: {
    headline: "In 60 seconds, know if it's a stroke.",
    subheadline: 'BE-FAST Stroke Check spots the signs fast.',
    startCheckCta: 'Start 60-second check',
    toggleThemeLabel: 'Toggle color theme',
    howItWorks: {
      check: 'Check for BE-FAST signs',
      decide: 'Decide on urgent care',
      act: 'Act fast with 108 & nearby hospitals',
    },
    learnSigns: {
      title: 'Learn the 5 BE-FAST signs',
      body: 'Balance, Eyes, Face, Arm, Speech',
    },
    notDiagnosis: 'Not a medical diagnosis.',
    whyTrust: 'Why trust this app?',
    whyTrustBody:
      'Built on standard clinical BE-FAST stroke screening rules. Runs 100% offline with zero tracking or servers.',
    offline: 'Offline',
    private: 'Private',
    languages: '3 languages',
  },
  hi: {
    headline: '60 सेकंड में जानें कि क्या यह स्ट्रोक है।',
    subheadline: 'BE-FAST जांच लक्षणों को तुरंत पहचानने में मदद करती है।',
    startCheckCta: '60-सेकंड जांच शुरू करें',
    toggleThemeLabel: 'रंग थीम बदलें',
    howItWorks: {
      check: 'BE-FAST लक्षणों की जांच करें',
      decide: 'आपातकालीन देखभाल तय करें',
      act: '108 और नजदीकी अस्पताल से तुरंत कदम उठाएं',
    },
    learnSigns: {
      title: 'BE-FAST के 5 लक्षण जानें',
      body: 'संतुलन, आंखें, चेहरा, हाथ, बोलना',
    },
    notDiagnosis: 'यह चिकित्सीय निदान नहीं है।',
    whyTrust: 'इस ऐप पर भरोसा क्यों करें?',
    whyTrustBody:
      'मानक क्लिनिकल BE-FAST स्ट्रोक जांच नियमों पर आधारित। बिना ट्रैकिंग या सर्वर के 100% ऑफ़लाइन काम करता है।',
    offline: 'ऑफ़लाइन',
    private: 'निजी',
    languages: '3 भाषाएं',
  },
  mr: {
    headline: '60 सेकंदांत स्ट्रोकची लक्षणे तपासा.',
    subheadline: 'BE-FAST तपासणी लक्षणे लवकर ओळखण्यास मदत करते.',
    startCheckCta: '60-सेकंद तपासणी सुरू करा',
    toggleThemeLabel: 'रंग थीम बदला',
    howItWorks: {
      check: 'BE-FAST लक्षणांची तपासणी करा',
      decide: 'तातडीची काळजी ठरवा',
      act: '108 आणि जवळच्या रुग्णालयाशी त्वरित संपर्क साधा',
    },
    learnSigns: {
      title: 'BE-FAST ची 5 लक्षणे जाणून घ्या',
      body: 'तोल, डोळे, चेहरा, हात, बोलणे',
    },
    notDiagnosis: 'हे वैद्यकीय निदान नाही.',
    whyTrust: 'या अ‍ॅपवर विश्वास का ठेवावा?',
    whyTrustBody:
      'प्रमाणित क्लिनिकल BE-FAST स्ट्रोक तपासणी नियमांवर आधारित. कोणतेही सर्व्हर किंवा ट्रॅकिंग न वापरता 100% ऑफलाइन चालते.',
    offline: 'ऑफलाइन',
    private: 'खाजगी',
    languages: '3 भाषा',
  },
};

export interface HomeScreenProps {
  language: Language;
  setLanguage: (next: Language) => void;
  setTheme: Dispatch<SetStateAction<'light' | 'dark'>>;
  onStartCheck?: () => void;
}

/**
 * Always-on Calm Home screen shown on every app launch.
 * Features signature brand identity, dominant CTA, and offline trust cues.
 */
export const HomeScreen = memo(function HomeScreen({
  language,
  setLanguage,
  setTheme,
  onStartCheck,
}: HomeScreenProps) {
  const [showTrustInfo, setShowTrustInfo] = useState(false);

  const copy = HOME_COPY[language];
  const appCopy = I18N[language];

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="min-h-dvh w-full bg-[var(--color-bg)] text-[var(--color-text)] overflow-x-clip">
      <div className="max-w-md mx-auto p-4 pt-8">
        {/* Brand + language + theme controls */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <BrandLogo variant="primary" width={120} height={40} />
          <div
            role="group"
            aria-label={appCopy.wizard.languageGroupLabel}
            className="flex items-center gap-3"
          >
            {LANGUAGES.map((langCode) => {
              const isSelected = language === langCode;
              return (
                <button
                  key={langCode}
                  type="button"
                  aria-label={appCopy.languageLabels[langCode]}
                  aria-pressed={isSelected}
                  onClick={() => setLanguage(langCode)}
                  className={`min-h-[48px] min-w-[48px] rounded-xl border px-3 py-2 text-[20px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
                    isSelected
                      ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-[var(--color-on-solid)]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-border)]'
                  }`}
                >
                  {appCopy.shortLanguageLabels[langCode]}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={copy.toggleThemeLabel}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[var(--color-border-subtle)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] hover:border-[var(--color-border)] transition-colors cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
            >
              <SunMoon className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Hero: logo + headline */}
        <div className="text-center mb-8">
          <BrandLogo
            variant="icon"
            width={80}
            height={80}
            className="mx-auto mb-3"
          />
          <h1 className="text-3xl font-bold text-[var(--color-text)] leading-tight mb-2">
            {copy.headline}
          </h1>
          <p className="text-[20px] text-[var(--color-text-muted)] leading-relaxed">
            {copy.subheadline}
          </p>
        </div>

        {/* Dominant CTA: Start check */}
        <div className="w-full max-w-md mb-6">
          <button
            type="button"
            onClick={() => onStartCheck?.()}
            className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl border-2 border-[var(--color-brand)] bg-[var(--color-brand)] px-6 py-3 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] shadow-[var(--shadow-card)] cursor-pointer active:scale-[0.98] active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] transition-transform"
          >
            <Plus className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{copy.startCheckCta}</span>
          </button>
        </div>

        {/* Trust chips */}
        <div className="flex flex-wrap gap-3 mb-6">
          <span className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[20px] font-semibold bg-[var(--color-brand)] text-[var(--color-on-solid)]">
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.offline}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[20px] font-semibold bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border-subtle)]">
            <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.private}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[20px] font-semibold bg-[var(--color-brand)] text-[var(--color-on-solid)]">
            <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copy.languages}</span>
          </span>
        </div>

        {/* How it works: 3 steps */}
        <ol className="space-y-3 list-none p-0 m-0">
          {STEPS.map((step, i) => (
            <li
              key={step}
              className="flex items-center gap-3 opacity-100 transition-opacity"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-[var(--color-brand)] text-[var(--color-on-solid)] text-[20px] font-bold">
                {i + 1}
              </span>
              <span className="text-[20px] font-medium text-[var(--color-text)]">
                {copy.howItWorks[step]}
              </span>
            </li>
          ))}
        </ol>

        {/* Learn the 5 signs */}
        <details className="mt-6 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
          <summary className="min-h-[48px] flex items-center cursor-pointer text-[20px] font-semibold text-[var(--color-brand-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]">
            {copy.learnSigns.title}
          </summary>
          <p className="text-[20px] text-[var(--color-text-muted)] my-3">
            {copy.learnSigns.body}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[20px] font-medium text-[var(--color-text)]">
            {BEFAST_DOMAINS.map((domain) => {
              const sign = appCopy.befast[domain];
              return (
                <div
                  key={domain}
                  className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] px-3 py-2"
                >
                  <span className="font-bold">{sign.letter}</span>
                  {' — '}
                  <span>{sign.title}</span>
                </div>
              );
            })}
          </div>
        </details>

        {/* Trust footer */}
        <div className="mt-6 text-[20px] text-[var(--color-text-muted)] flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span>{copy.notDiagnosis}</span>
            <button
              type="button"
              aria-expanded={showTrustInfo}
              onClick={() => setShowTrustInfo((prev) => !prev)}
              className="min-h-[48px] min-w-[48px] inline-flex items-center underline text-[20px] font-semibold text-[var(--color-brand-text)] hover:text-[var(--color-brand-strong)] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]"
            >
              {copy.whyTrust}
            </button>
          </div>
          {showTrustInfo && (
            <p className="m-0 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 text-[20px] text-[var(--color-text)]">
              {copy.whyTrustBody}
            </p>
          )}
        </div>
      </div>
    </div>
  );
});
