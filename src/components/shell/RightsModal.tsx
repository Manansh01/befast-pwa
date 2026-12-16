import { useEffect, useRef } from 'react';
import { PhoneCall, Scale, X } from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { Language } from '../../types/stroke';

export interface RightsModalProps {
  language: Language;
  onClose: () => void;
}

/**
 * Dedicated Indian Emergency Law & Citizen Rights modal kept separate from
 * high-stress triage flows while preserving unobstructed Call 108 access.
 */
export function RightsModal({ language, onClose }: RightsModalProps) {
  const copy = PRANA_COPY[language];
  const i18n = I18N[language];
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-3">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-transparent"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rights-modal-title"
        className="relative z-10 animate-sheet-up w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <a
            href={AMBULANCE_TEL_URI}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent-crimson)] px-4 py-2 text-[16px] font-bold text-white no-underline shadow-sm"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{i18n.headerCall108Cta}</span>
          </a>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.rights.close}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-2xl bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)] inline-flex items-center justify-center shrink-0">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="rights-modal-title"
              className="m-0 text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]"
            >
              {copy.rights.title}
            </h2>
            <p className="m-0 mt-0.5 text-[15px] text-[var(--text-secondary)]">
              {copy.rights.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {copy.rights.items.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] p-4 flex flex-col gap-1.5"
            >
              <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--tint-teal-fg)]">
                {item.statute}
              </span>
              <h3 className="m-0 text-[18px] font-bold text-[var(--text-primary)]">
                {item.title}
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {item.body}
              </p>
            </article>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[18px] font-bold text-[var(--bg-surface)] cursor-pointer"
        >
          {copy.rights.close}
        </button>
      </section>
    </div>
  );
}
