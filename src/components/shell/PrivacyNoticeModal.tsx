import { useEffect, useRef, useState } from 'react';
import { Download, PhoneCall, ShieldAlert, Trash2, X } from 'lucide-react';
import { clearPranaIndexedDb } from '../../db/pranaDb';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { Language } from '../../types/stroke';
import {
  buildDeviceDataExport,
  wipeAllLocalUserData,
} from '../../utils/medicalProfile';

export interface PrivacyNoticeModalProps {
  language: Language;
  isFirstRunPrompt?: boolean;
  onAccept: () => void;
  onWipeComplete: () => void;
  onClose?: () => void;
}

/**
 * Calm DPDP Act 2023 Privacy Notice, Medical Disclaimer & Device Data Controls.
 * Always keeps Call 108 unobstructed in the top modal header (Invariant I3).
 */
export function PrivacyNoticeModal({
  language,
  isFirstRunPrompt = false,
  onAccept,
  onWipeComplete,
  onClose,
}: PrivacyNoticeModalProps) {
  const copy = PRANA_COPY[language];
  const i18n = I18N[language];
  const [exported, setExported] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wiped, setWiped] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onClose) {
          onClose();
        } else {
          onAccept();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onAccept, onClose]);

  const handleExport = () => {
    const json = buildDeviceDataExport();
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'prana108-local-data.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExported(true);
    } catch {
      setExported(false);
    }
  };

  const handleWipe = () => {
    if (!confirmWipe) {
      setConfirmWipe(true);
      return;
    }
    wipeAllLocalUserData();
    void clearPranaIndexedDb();
    setWiped(true);
    setConfirmWipe(false);
    onWipeComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-3">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
        className="animate-sheet-up w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <a
            href={AMBULANCE_TEL_URI}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent-crimson)] px-4 py-2 text-[16px] font-bold text-white no-underline shadow-sm"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{i18n.headerCall108Cta}</span>
          </a>

          {onClose && !isFirstRunPrompt && (
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.settings.close}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <h2
            id="privacy-modal-title"
            className="m-0 text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]"
          >
            {copy.privacy.title}
          </h2>
          <p className="m-0 text-[15px] text-[var(--text-secondary)]">
            {copy.privacy.subtitle}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--accent-amber)]/35 bg-[var(--color-unsure-soft)] p-3.5 flex items-start gap-3">
          <ShieldAlert
            className="h-5 w-5 shrink-0 text-[var(--accent-amber)] mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <p className="m-0 text-[16px] font-bold text-[var(--color-unsure-text)]">
              {copy.privacy.disclaimerTitle}
            </p>
            <p className="m-0 text-[15px] leading-snug text-[var(--text-primary)]">
              {copy.privacy.disclaimerBody}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] p-3.5">
            <p className="m-0 text-[16px] font-bold text-[var(--text-primary)]">
              {copy.privacy.onDeviceTitle}
            </p>
            <p className="m-0 mt-1 text-[15px] leading-snug text-[var(--text-secondary)]">
              {copy.privacy.onDeviceBody}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] p-3.5">
            <p className="m-0 text-[16px] font-bold text-[var(--text-primary)]">
              {copy.privacy.onlineTitle}
            </p>
            <p className="m-0 mt-1 text-[15px] leading-snug text-[var(--text-secondary)]">
              {copy.privacy.onlineBody}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[15px] font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {exported ? copy.privacy.exportDone : copy.privacy.exportCta}
            </span>
          </button>

          <button
            type="button"
            onClick={handleWipe}
            className="flex-1 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] px-3 py-2 text-[15px] font-semibold text-[var(--color-emergency-text)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {wiped
                ? copy.privacy.wipedDone
                : confirmWipe
                  ? copy.privacy.wipeConfirm
                  : copy.privacy.wipeCta}
            </span>
          </button>
        </div>

        <button
          ref={primaryRef}
          type="button"
          onClick={onAccept}
          className="w-full min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[18px] font-bold text-[var(--bg-surface)] cursor-pointer transition-transform active:scale-[0.985]"
        >
          {copy.privacy.acceptCta}
        </button>
      </section>
    </div>
  );
}
