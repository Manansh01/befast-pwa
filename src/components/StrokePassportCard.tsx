import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { TIMINGS_MS } from '../constants/app';
import { I18N } from '../data/i18n';
import type { RankedHospital } from '../engine/hospitalRanker';
import type { TriageOutcome } from '../engine/triageEngine';
import type {
  BefastDomain,
  Language,
  SemiPersistentPassportFields,
} from '../types/stroke';
import { copyTextToClipboard } from '../utils/clipboard';
import { formatElapsedLastKnownWell } from '../utils/lkwTimer';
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
import { isStorageAvailable } from '../utils/storage';
import { LastKnownWellSection } from './passport/LastKnownWellSection';
import { PassportIntakeForm } from './passport/PassportIntakeForm';
import { PassportShareSection } from './passport/PassportShareSection';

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

interface StrokePassportCardProps {
  language: Language;
  outcome: TriageOutcome;
  nearestHospital?: RankedHospital | undefined;
  onAnnounce?: ((message: string) => void) | undefined;
}

/**
 * Displays per-episode BE-FAST summary, live Last Known Well timer,
 * reload-gated patient intake fields, offline QR code, and safe share actions.
 */
export function StrokePassportCard({
  language,
  outcome,
  nearestHospital,
  onAnnounce,
}: StrokePassportCardProps) {
  const copy = I18N[language];

  const [storageAvailable] = useState<boolean>(isStorageAvailable);
  const [lastKnownWell, setLastKnownWell] = useState<string>('');
  const [lastKnownWellSelectedAt, setLastKnownWellSelectedAt] =
    useState<Date | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );
  const copyTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (lastKnownWellSelectedAt === null) {
      return;
    }
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, TIMINGS_MS.minuteInterval);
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
        setSavedAtIso(saveSemiPersistentPassport(next, new Date()));
      }
      return next;
    });
  };

  const handleConfirmSavedDetails = () => {
    setSemiPersistentConfirmed(true);
    setShowSavedBanner(false);
    setSavedAtIso(saveSemiPersistentPassport(fields, new Date()));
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
    const copied = await copyTextToClipboard(shareText);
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
      }, TIMINGS_MS.copyFeedback);
    } else {
      setCopyStatus('failed');
    }
  };

  const lkwTimerText = useMemo(
    () =>
      formatElapsedLastKnownWell(lastKnownWellSelectedAt, nowMs, copy.passport),
    [lastKnownWellSelectedAt, nowMs, copy.passport],
  );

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
          className="h-6 w-6 text-[var(--color-emergency)] shrink-0 breathe"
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

      <LastKnownWellSection
        language={language}
        lastKnownWell={lastKnownWell}
        isSelectedTimestampSet={lastKnownWellSelectedAt !== null}
        timerText={lkwTimerText}
        onSelect={(canonicalValue, selectedAt) => {
          setLastKnownWell(canonicalValue);
          setLastKnownWellSelectedAt(selectedAt);
          setNowMs(selectedAt.getTime());
        }}
      />

      <PassportIntakeForm
        language={language}
        fields={fields}
        showSavedBanner={showSavedBanner}
        bannerMessage={bannerMessage}
        semiPersistentConfirmed={semiPersistentConfirmed}
        onConfirmSaved={handleConfirmSavedDetails}
        onClearSaved={handleClearSavedDetails}
        onBloodThinnerChange={(status) =>
          updateSemiPersistentFields((prev) => ({
            ...prev,
            onBloodThinners: status,
          }))
        }
        onAgeChange={(ageDigits) =>
          updateSemiPersistentFields((prev) => ({
            ...prev,
            patientAge: ageDigits,
          }))
        }
        onPhoneChange={(phone) =>
          updateSemiPersistentFields((prev) => ({
            ...prev,
            emergencyContactPhone: phone,
          }))
        }
      />

      <PassportShareSection
        language={language}
        shareText={shareText}
        whatsAppUrl={whatsAppUrl}
        smsUrl={smsUrl}
        storageAvailable={storageAvailable}
        copyStatus={copyStatus}
        onCopySummary={() => {
          void handleCopySummary();
        }}
        onClearPassport={handleClearPassport}
      />
    </section>
  );
}
