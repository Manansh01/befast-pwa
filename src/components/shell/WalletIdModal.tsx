import { useEffect, useRef } from 'react';
import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { MedicalProfile } from '../../types/passport';
import type { Language } from '../../types/stroke';
import { PranaLogo } from '../brand/PranaLogo';

export interface WalletIdModalProps {
  language: Language;
  profile: MedicalProfile;
  onClose: () => void;
}

/**
 * Printable Apple Health-style Wallet & Fridge Emergency QR Card.
 * Forces a ceramic-white QR zone even in Matte Graphite dark mode for reliable camera scanning.
 */
export function WalletIdModal({
  language,
  profile,
  onClose,
}: WalletIdModalProps) {
  const copy = PRANA_COPY[language];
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

  const qrPayload = JSON.stringify({
    v: 2,
    app: 'Prana108',
    name: profile.fullName || undefined,
    age: profile.patientAge || undefined,
    bg: profile.bloodGroup !== 'unknown' ? profile.bloodGroup : undefined,
    thinners: profile.onBloodThinners,
    allergies: profile.allergies || undefined,
    conditions: profile.chronicConditions || undefined,
    abha: profile.abhaId || undefined,
    ice: profile.emergencyContactPhone || undefined,
  });

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      // Ignore print failures in restricted headless environments.
    }
  };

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
        aria-labelledby="wallet-card-title"
        className="relative z-10 animate-sheet-up w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="wallet-card-title"
              className="m-0 text-[20px] font-extrabold text-[var(--text-primary)]"
            >
              {copy.walletCard.title}
            </h2>
            <p className="m-0 text-[14px] text-[var(--text-secondary)]">
              {copy.walletCard.subtitle}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.walletCard.closeCta}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <article
          id="wallet-id-print-card"
          className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2.5">
              <PranaLogo variant="mark" size="sm" />
              <div>
                <p className="m-0 text-[18px] font-extrabold leading-tight text-[var(--text-primary)]">
                  <span>Prana</span>{' '}
                  <span className="text-[var(--accent-crimson)]">108</span>
                </p>
                <p className="m-0 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  EMERGENCY MEDICAL ID
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[var(--tint-crimson-bg)] px-3 py-1 font-mono-telemetry text-[15px] font-extrabold text-[var(--accent-crimson)]">
              {profile.bloodGroup === 'unknown' ? 'BG ?' : profile.bloodGroup}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[14px]">
            <div>
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.fullNameLabel}
              </span>
              <p className="m-0 font-bold text-[var(--text-primary)]">
                {profile.fullName || copy.walletCard.notSet}
              </p>
            </div>
            <div>
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.ageLabel}
              </span>
              <p className="m-0 font-bold font-mono-telemetry text-[var(--text-primary)]">
                {profile.patientAge || copy.walletCard.notSet}
              </p>
            </div>
            <div>
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.thinnersLabel}
              </span>
              <p className="m-0 font-bold text-[var(--text-primary)] uppercase">
                {profile.onBloodThinners}
              </p>
            </div>
            <div>
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.abhaLabel}
              </span>
              <p className="m-0 font-bold font-mono-telemetry text-[var(--text-primary)]">
                {profile.abhaId || copy.walletCard.notSet}
              </p>
            </div>
            <div className="col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.allergiesLabel}
              </span>
              <p className="m-0 font-semibold text-[var(--text-primary)]">
                {profile.allergies || copy.walletCard.notSet}
              </p>
            </div>
            <div className="col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.conditionsLabel}
              </span>
              <p className="m-0 font-semibold text-[var(--text-primary)]">
                {profile.chronicConditions || copy.walletCard.notSet}
              </p>
            </div>
            <div className="col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {copy.medicalId.icePhoneLabel}
              </span>
              <p className="m-0 font-bold font-mono-telemetry text-[var(--text-primary)]">
                {profile.emergencyContactName
                  ? `${profile.emergencyContactName} · `
                  : ''}
                {profile.emergencyContactPhone || copy.walletCard.notSet}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3 border border-[#E5E7EB]">
            <QRCodeSVG
              value={qrPayload}
              size={148}
              level="M"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
            <span className="text-[12px] font-semibold text-[#475569]">
              {copy.walletCard.qrCaption}
            </span>
          </div>
        </article>

        <button
          type="button"
          onClick={handlePrint}
          className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[18px] font-bold text-[var(--bg-surface)] cursor-pointer"
        >
          <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.walletCard.printCta}</span>
        </button>
      </section>
    </div>
  );
}
