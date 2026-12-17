import { useEffect, useRef, useState } from 'react';
import { PhoneCall, ShieldCheck, X } from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../../constants/app';
import { I18N } from '../../data/i18n';
import { PRANA_COPY } from '../../data/pranaCopy';
import {
  isSupabaseConfigured,
  requestSupabasePhoneOtp,
  verifySupabasePhoneOtp,
} from '../../services/supabaseClient';
import type { CallerSessionState } from '../../types/prealert';
import type { Language } from '../../types/stroke';
import { maskIndianPhone, saveCallerSession } from '../../utils/medicalProfile';

export interface OtpVerifySheetProps {
  language: Language;
  onVerified: (session: CallerSessionState) => void;
  onClose: () => void;
}

const PREVIEW_OTP_CODE = '108108';

/**
 * Quick +91 Phone OTP onboarding drawer strictly for fast automated ER Pre-Alerts
 * and hospital submissions/verifications. Calling 108 and all emergency protocols
 * never require OTP (Invariant I3).
 */
export function OtpVerifySheet({
  language,
  onVerified,
  onClose,
}: OtpVerifySheetProps) {
  const copy = PRANA_COPY[language];
  const i18n = I18N[language];
  const [phoneDigits, setPhoneDigits] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [otpCode, setOtpCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, step]);

  const handleSendOtp = async () => {
    const clean = phoneDigits.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(clean)) {
      setErrorMsg(copy.otp.invalidPhoneError);
      return;
    }
    if (isSupabaseConfigured()) {
      setSubmitting(true);
      const res = await requestSupabasePhoneOtp(`+91${clean}`);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? copy.otp.invalidPhoneError);
        return;
      }
    }
    setErrorMsg(null);
    setStep('code');
  };

  const handleVerifyCode = async () => {
    const cleanPhone = phoneDigits.replace(/\D/g, '');
    const cleanCode = otpCode.replace(/\D/g, '');

    if (isSupabaseConfigured()) {
      setSubmitting(true);
      const res = await verifySupabasePhoneOtp(`+91${cleanPhone}`, cleanCode);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(copy.otp.invalidCodeError);
        return;
      }
    } else if (cleanCode !== PREVIEW_OTP_CODE) {
      setErrorMsg(copy.otp.invalidCodeError);
      return;
    }

    const nextSession: CallerSessionState = {
      isOtpVerified: true,
      maskedPhone: maskIndianPhone(phoneDigits),
      trustTier: 'otp_verified',
      falseAlertStrikes: 0,
      cooldownUntilIso: null,
    };
    saveCallerSession(nextSession);
    onVerified(nextSession);
    onClose();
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
        aria-labelledby="otp-sheet-title"
        className="relative z-10 animate-sheet-up w-full max-w-md rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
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
            type="button"
            onClick={onClose}
            aria-label={copy.otp.close}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-2xl bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)] inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="otp-sheet-title"
              className="m-0 text-[22px] font-extrabold tracking-tight text-[var(--text-primary)]"
            >
              {copy.otp.title}
            </h2>
            <p className="m-0 mt-0.5 text-[15px] text-[var(--text-secondary)]">
              {copy.otp.subtitle}
            </p>
          </div>
        </div>

        <p className="m-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] px-3.5 py-2.5 text-[15px] font-medium text-[var(--text-primary)]">
          {copy.otp.noGateNote}
        </p>

        {step === 'phone' ? (
          <div className="flex flex-col gap-3">
            <label
              htmlFor="otp-phone-input"
              className="text-[16px] font-bold text-[var(--text-primary)]"
            >
              {copy.otp.phoneLabel}
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5">
              <span className="font-mono-telemetry text-[18px] font-bold text-[var(--text-secondary)]">
                +91
              </span>
              <input
                ref={inputRef}
                id="otp-phone-input"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phoneDigits}
                onChange={(e) =>
                  setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder={copy.otp.phonePlaceholder}
                className="w-full min-h-[48px] bg-transparent border-0 text-[20px] font-mono-telemetry text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="m-0 text-[15px] font-semibold text-[var(--color-emergency-text)]"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSendOtp()}
              className="w-full min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-[var(--text-primary)] px-5 py-3 text-[18px] font-bold text-[var(--bg-surface)] cursor-pointer disabled:opacity-50"
            >
              {copy.otp.sendOtpCta}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="otp-code-input"
                className="text-[16px] font-bold text-[var(--text-primary)]"
              >
                {copy.otp.codeLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setErrorMsg(null);
                }}
                className="min-h-[48px] bg-transparent border-0 text-[15px] font-semibold text-[var(--tint-teal-fg)] underline cursor-pointer"
              >
                {copy.otp.changePhoneCta}
              </button>
            </div>

            <input
              ref={inputRef}
              id="otp-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder={copy.otp.codePlaceholder}
              className="w-full min-h-[52px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-center text-[22px] font-mono-telemetry tracking-[0.35em] text-[var(--text-primary)] focus:outline-2 focus:outline-[var(--accent-crimson)]"
            />

            <p className="m-0 text-[14px] text-[var(--text-secondary)]">
              {copy.otp.demoCodeHint}
            </p>

            {errorMsg && (
              <p
                role="alert"
                className="m-0 text-[15px] font-semibold text-[var(--color-emergency-text)]"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleVerifyCode()}
              className="w-full min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-[var(--accent-crimson)] px-5 py-3 text-[18px] font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {copy.otp.verifyCta}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
