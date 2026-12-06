import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  FileText,
  MessageCircle,
  QrCode,
  Send,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { I18N } from '../data/i18n';
import type { RankedHospital } from '../engine/hospitalRanker';
import type { TriageOutcome } from '../engine/triageEngine';
import type {
  BefastDomain,
  BloodThinnerStatus,
  Language,
  SemiPersistentPassportFields,
} from '../types/stroke';
import {
  buildPassportPayload,
  buildSafeSmsUrl,
  buildSafeWhatsAppUrl,
  clearSemiPersistentPassport,
  DEFAULT_SEMI_PERSISTENT_FIELDS,
  formatSavedAtLocale,
  loadSemiPersistentPassport,
  saveSemiPersistentPassport,
} from '../utils/passport';

type LastKnownWellKey =
  'within30Min' | 'min30To3Hr' | 'hr3To4Half' | 'over4HalfOrWakeUp' | 'unsure';

const LAST_KNOWN_WELL_KEYS: readonly LastKnownWellKey[] = [
  'within30Min',
  'min30To3Hr',
  'hr3To4Half',
  'over4HalfOrWakeUp',
  'unsure',
];

const BLOOD_THINNER_OPTIONS: readonly BloodThinnerStatus[] = [
  'yes',
  'no',
  'unknown',
];

function formatSigns(
  domains: readonly BefastDomain[],
  language: Language,
): string {
  const copy = I18N[language];
  if (domains.length === 0) {
    return copy.passport.noneReported;
  }
  return domains.map((domain) => copy.befast[domain].title).join(', ');
}

export interface StrokePassportCardProps {
  language: Language;
  outcome: TriageOutcome;
  nearestHospital?: RankedHospital | undefined;
  onAnnounce?: ((message: string) => void) | undefined;
}

function checkStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return false;
    }
    const probeKey = '__befast_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function StrokePassportCard({
  language,
  outcome,
  nearestHospital,
  onAnnounce,
}: StrokePassportCardProps) {
  const copy = I18N[language];

  const [storageAvailable] = useState<boolean>(checkStorageAvailable);
  const [lastKnownWell, setLastKnownWell] = useState<string>('');
  const [lastKnownWellSelectedAt, setLastKnownWellSelectedAt] =
    useState<Date | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (lastKnownWellSelectedAt === null) {
      return;
    }
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(id);
    };
  }, [lastKnownWellSelectedAt]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const [initialLoaded] = useState(() => loadSemiPersistentPassport());
  const [fields, setFields] = useState<SemiPersistentPassportFields>(
    initialLoaded.fields,
  );
  const [savedAtIso, setSavedAtIso] = useState<string | null>(
    initialLoaded.savedAtIso,
  );
  const [showSavedBanner, setShowSavedBanner] = useState<boolean>(
    initialLoaded.hasSavedValues,
  );
  const [semiPersistentConfirmed, setSemiPersistentConfirmed] =
    useState<boolean>(!initialLoaded.hasSavedValues);

  const shareText = useMemo(
    () =>
      buildPassportPayload(
        {
          positiveSigns: outcome.positiveSigns,
          unsureSigns: outcome.unsureSigns,
          lastKnownWell,
          lastKnownWellSelectedAt,
          onBloodThinners: fields.onBloodThinners,
          patientAge: fields.patientAge,
          emergencyContactPhone: fields.emergencyContactPhone,
          semiPersistentConfirmed,
          nearestHospital,
        },
        new Date(),
      ),
    [
      outcome.positiveSigns,
      outcome.unsureSigns,
      lastKnownWell,
      lastKnownWellSelectedAt,
      fields,
      semiPersistentConfirmed,
      nearestHospital,
    ],
  );

  const whatsAppUrl = useMemo(
    () => buildSafeWhatsAppUrl(shareText),
    [shareText],
  );

  const smsUrl = useMemo(() => {
    const cleanedPhone = semiPersistentConfirmed
      ? fields.emergencyContactPhone.trim()
      : '';
    return buildSafeSmsUrl(
      shareText,
      cleanedPhone.length > 0 ? cleanedPhone : undefined,
    );
  }, [shareText, semiPersistentConfirmed, fields.emergencyContactPhone]);

  const updateSemiPersistentFields = (
    updater: (
      prev: SemiPersistentPassportFields,
    ) => SemiPersistentPassportFields,
  ) => {
    setFields((prev) => {
      const next = updater(prev);
      if (semiPersistentConfirmed) {
        const nextSavedAt = saveSemiPersistentPassport(next, new Date());
        setSavedAtIso(nextSavedAt);
      }
      return next;
    });
  };

  const handleConfirmSavedDetails = () => {
    setSemiPersistentConfirmed(true);
    setShowSavedBanner(false);
    const updatedSavedAt = saveSemiPersistentPassport(fields, new Date());
    setSavedAtIso(updatedSavedAt);
  };

  const handleClearSavedDetails = () => {
    clearSemiPersistentPassport();
    setFields({ ...DEFAULT_SEMI_PERSISTENT_FIELDS });
    setSavedAtIso(null);
    setShowSavedBanner(false);
    setSemiPersistentConfirmed(true);
  };

  const handleClearPassport = () => {
    clearSemiPersistentPassport();
    setLastKnownWell('');
    setLastKnownWellSelectedAt(null);
    setFields({ ...DEFAULT_SEMI_PERSISTENT_FIELDS });
    setSavedAtIso(null);
    setShowSavedBanner(false);
    setSemiPersistentConfirmed(true);
  };

  const handleCopySummary = async () => {
    let copied = false;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(shareText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    if (copied) {
      setCopyStatus('copied');
      onAnnounce?.(copy.passport.copiedAnnouncement);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 3000);
    } else {
      setCopyStatus('failed');
    }
  };

  const lkwTimerText = useMemo(() => {
    if (lastKnownWellSelectedAt === null) {
      return copy.passport.lkwUnsetPrompt;
    }
    const elapsedMins = Math.max(
      0,
      Math.floor((nowMs - lastKnownWellSelectedAt.getTime()) / 60_000),
    );
    const hours = Math.floor(elapsedMins / 60);
    const mins = elapsedMins % 60;
    const formattedDuration =
      hours > 0
        ? copy.passport.lkwDurationHoursMins
            .replace('{h}', String(hours))
            .replace('{m}', String(mins))
        : copy.passport.lkwDurationMins.replace('{m}', String(mins));
    return copy.passport.lkwElapsedLabel.replace('{time}', formattedDuration);
  }, [lastKnownWellSelectedAt, nowMs, copy.passport]);

  const bannerMessage = savedAtIso
    ? copy.passport.savedDetailsBannerWithDate.replace(
        '{date}',
        formatSavedAtLocale(savedAtIso, language),
      )
    : copy.passport.savedDetailsBannerNoDate;

  return (
    <section
      aria-labelledby="stroke-passport-heading"
      className="w-full rounded-[20px] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] p-4 flex flex-col gap-4"
    >
      <div className="flex items-center gap-2">
        <FileText
          className="h-6 w-6 text-[var(--color-emergency)] shrink-0"
          aria-hidden="true"
        />
        <h2
          id="stroke-passport-heading"
          className="text-[22px] font-bold leading-snug text-[var(--color-text)] m-0"
        >
          {copy.passport.title}
        </h2>
      </div>

      <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] p-3 flex flex-col gap-2 text-[20px]">
        <p className="m-0 font-semibold text-[var(--color-emergency-text)]">
          {copy.passport.positiveSigns}:{' '}
          <span className="font-bold">
            {formatSigns(outcome.positiveSigns, language)}
          </span>
        </p>
        <p className="m-0 font-semibold text-[var(--color-unsure-text)]">
          {copy.passport.unsureSigns}:{' '}
          <span className="font-bold">
            {formatSigns(outcome.unsureSigns, language)}
          </span>
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-[20px] font-bold text-[var(--color-text)]">
          {copy.lastKnownWell.label}
        </span>
        <p className="text-[20px] font-normal text-[var(--color-text-muted)] m-0">
          {copy.lastKnownWell.hint}
        </p>

        <div
          role="status"
          data-testid="lkw-timer-chip"
          className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-[20px] font-semibold ${
            lastKnownWellSelectedAt !== null
              ? 'border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] text-[var(--color-emergency-text)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text)]'
          }`}
        >
          <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{lkwTimerText}</span>
        </div>
        <div className="flex flex-col gap-3">
          {LAST_KNOWN_WELL_KEYS.map((optionKey) => {
            const canonicalValue = I18N.en.lastKnownWell.options[optionKey];
            const localizedLabel = copy.lastKnownWell.options[optionKey];
            const isSelected = lastKnownWell === canonicalValue;

            return (
              <button
                key={optionKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  const selectedNow = new Date();
                  setLastKnownWell(canonicalValue);
                  setLastKnownWellSelectedAt(selectedNow);
                  setNowMs(selectedNow.getTime());
                }}
                className={`w-full min-h-[48px] min-w-[48px] rounded-2xl border-2 px-4 py-3 text-left text-[20px] font-semibold leading-snug break-words cursor-pointer transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)] ${
                  isSelected
                    ? 'border-[var(--color-emergency)] bg-[var(--color-emergency)] text-[#FFFFFF]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-border)]'
                }`}
              >
                {localizedLabel}
              </button>
            );
          })}
        </div>
      </div>

      {showSavedBanner && (
        <div
          role="region"
          aria-label={bannerMessage}
          className="rounded-2xl border-2 border-[var(--color-unsure)] bg-[var(--color-unsure-soft)] p-3 flex flex-col gap-3"
        >
          <p className="text-[20px] font-bold leading-snug text-[var(--color-unsure-text)] m-0 break-words">
            {bannerMessage}
          </p>
          <div className="flex flex-wrap w-full items-stretch gap-3">
            <button
              type="button"
              onClick={handleConfirmSavedDetails}
              className="flex-1 basis-[120px] min-w-0 min-h-[48px] rounded-2xl bg-[var(--color-text)] px-3 py-2 text-[20px] font-bold leading-tight text-[var(--color-surface)] break-words cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
            >
              {copy.passport.confirmUseSavedCta}
            </button>
            <button
              type="button"
              onClick={handleClearSavedDetails}
              className="flex-1 basis-[96px] min-w-0 min-h-[48px] rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-bold leading-tight text-[var(--color-text)] break-words cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              {copy.passport.clearBannerCta}
            </button>
          </div>
        </div>
      )}

      {!semiPersistentConfirmed && (
        <p
          role="status"
          className="inline-flex items-start gap-2 rounded-2xl border-2 border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] px-3 py-2 text-[20px] font-semibold leading-snug text-[var(--color-emergency-text)] m-0 break-words"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-1" aria-hidden="true" />
          <span>{copy.passport.unconfirmedBadge}</span>
        </p>
      )}

      <div
        data-unconfirmed={!semiPersistentConfirmed ? 'true' : 'false'}
        className={`flex flex-col gap-4 rounded-2xl ${
          !semiPersistentConfirmed
            ? 'border-2 border-dashed border-[var(--color-emergency)] p-3 opacity-85'
            : ''
        }`}
      >
        <div className="flex flex-col gap-3">
          <span className="text-[20px] font-bold text-[var(--color-text)]">
            {copy.passport.bloodThinnersQuestion}
          </span>
          <div className="flex flex-wrap w-full items-stretch gap-3">
            {BLOOD_THINNER_OPTIONS.map((option) => {
              const isSelected = fields.onBloodThinners === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    updateSemiPersistentFields((prev) => ({
                      ...prev,
                      onBloodThinners: option,
                    }))
                  }
                  className={`flex-1 basis-[88px] min-w-0 min-h-[48px] rounded-2xl border-2 px-2 py-2 text-[20px] font-bold leading-tight break-words whitespace-normal text-center cursor-pointer transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)] ${
                    isSelected
                      ? 'border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-surface)]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-border)]'
                  }`}
                >
                  {copy.passport.bloodThinnerOptions[option]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <label
            htmlFor="passport-patient-age"
            className="text-[20px] font-bold text-[var(--color-text)]"
          >
            {copy.passport.patientAge}
          </label>
          <input
            id="passport-patient-age"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            placeholder={copy.passport.patientAgePlaceholder}
            value={fields.patientAge}
            onChange={(event) => {
              const digits = event.target.value.replace(/[^\d]/g, '');
              updateSemiPersistentFields((prev) => ({
                ...prev,
                patientAge: digits,
              }));
            }}
            className="w-full min-h-[48px] rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
          />

          <label
            htmlFor="passport-family-contact"
            className="text-[20px] font-bold text-[var(--color-text)]"
          >
            {copy.passport.familyContact}
          </label>
          <input
            id="passport-family-contact"
            type="tel"
            inputMode="tel"
            maxLength={16}
            placeholder={copy.passport.familyContactPlaceholder}
            value={fields.emergencyContactPhone}
            onChange={(event) => {
              const phone = event.target.value;
              updateSemiPersistentFields((prev) => ({
                ...prev,
                emergencyContactPhone: phone,
              }));
            }}
            className="w-full min-h-[48px] rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
          />
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[var(--color-border)] bg-[#FFFFFF] p-4 flex flex-col items-center gap-3">
        <div className="flex items-center gap-2 text-[20px] font-bold text-[#0F172A]">
          <QrCode className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{copy.passport.showQrToErDoctor}</span>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] p-2 border border-[#CBD5E1]">
          <QRCodeSVG
            value={shareText}
            size={180}
            level="M"
            bgColor="#FFFFFF"
            fgColor="#0F172A"
            marginSize={2}
            title={copy.passport.qrAltLabel}
            aria-label={copy.passport.qrAltLabel}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-[20px] font-normal leading-snug text-[var(--color-text-muted)] m-0">
          {copy.passport.privacyNote}
        </p>

        {!storageAvailable && (
          <p
            role="status"
            className="rounded-2xl border border-[var(--color-unsure)] bg-[var(--color-unsure-soft)] px-3 py-2 text-[20px] font-medium text-[var(--color-unsure-text)] m-0"
          >
            {copy.passport.storageUnavailableNote}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            void handleCopySummary();
          }}
          className={`w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-[22px] font-bold leading-tight cursor-pointer transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)] ${
            copyStatus === 'copied'
              ? 'border-[var(--color-calm)] bg-[var(--color-calm-soft)] text-[var(--color-calm-text)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] active:bg-[var(--color-surface-muted)]'
          }`}
        >
          {copyStatus === 'copied' ? (
            <Check className="h-6 w-6 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="h-6 w-6 shrink-0" aria-hidden="true" />
          )}
          <span>
            {copyStatus === 'copied'
              ? copy.passport.copiedCta
              : copy.passport.copySummaryCta}
          </span>
        </button>

        {copyStatus === 'failed' && (
          <p
            role="status"
            className="text-[20px] font-medium text-[var(--color-unsure-text)] m-0"
          >
            {copy.passport.copyFailedNote}
          </p>
        )}

        <a
          href={whatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-text)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-surface)] no-underline shadow-sm active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
        >
          <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="text-center">{copy.passport.shareWhatsApp}</span>
        </a>

        <a
          href={smsUrl}
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[22px] font-bold leading-tight text-[var(--color-text)] no-underline active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <Send className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="text-center">{copy.passport.shareSms}</span>
        </a>

        <button
          type="button"
          onClick={handleClearPassport}
          className="w-full min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-[20px] font-semibold text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{copy.passport.clearPassportCta}</span>
        </button>
      </div>
    </section>
  );
}
