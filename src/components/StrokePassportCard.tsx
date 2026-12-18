import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, RotateCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PASSPORT_LIMITS, TIMINGS_MS } from '../constants/app';
import { I18N } from '../data/i18n';
import { M4_COPY } from '../data/m4Copy';
import { TRIAGE_UI_COPY } from '../data/triageContent';
import type { RankedHospital } from '../engine/hospitalRanker';
import type { TriageOutcome } from '../engine/triageEngine';
import type { ClinicalTriageVector } from '../types/emergency';
import type { MedicalProfile } from '../types/passport';
import type {
  BefastDomain,
  Language,
  SemiPersistentPassportFields,
} from '../types/stroke';
import { copyTextToClipboard } from '../utils/clipboard';
import { formatElapsedLastKnownWell } from '../utils/lkwTimer';
import { loadMedicalProfile } from '../utils/medicalProfile';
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
  triageVector?: ClinicalTriageVector | undefined;
  nearestHospital?: RankedHospital | undefined;
  medicalProfile?: MedicalProfile | undefined;
  onAnnounce?: ((message: string) => void) | undefined;
}

/**
 * Displays per-episode BE-FAST / emergency clinical summary, live Last Known Well timer,
 * reload-gated patient intake fields, offline QR code, Flip-to-Doctor view, and safe share actions.
 */
export function StrokePassportCard({
  language,
  outcome,
  triageVector,
  nearestHospital,
  medicalProfile: externalProfile,
  onAnnounce,
}: StrokePassportCardProps) {
  const copy = I18N[language];
  const m4Passport = M4_COPY[language].passportM4;
  const categoryLabel =
    triageVector && triageVector.category !== 'neuro'
      ? TRIAGE_UI_COPY[language].categoryHeaders[triageVector.category].title
      : null;
  const [doctorView, setDoctorView] = useState(false);
  const [storedProfile] = useState<MedicalProfile>(() => loadMedicalProfile());
  const activeProfile = externalProfile ?? storedProfile;

  const [storageAvailable] = useState<boolean>(isStorageAvailable);
  const [lastKnownWell, setLastKnownWell] = useState<string>('');
  const [lastKnownWellSelectedAt, setLastKnownWellSelectedAt] =
    useState<Date | null>(null);
  const [recordedAt] = useState<Date>(() => new Date());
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

  const resolvedThinners =
    fields.onBloodThinners !== 'unknown'
      ? fields.onBloodThinners
      : activeProfile.onBloodThinners;

  const shareText = useMemo(
    () =>
      buildPassportPayload(
        {
          positiveSigns: outcome.positiveSigns,
          unsureSigns: outcome.unsureSigns,
          lastKnownWell,
          lastKnownWellSelectedAt,
          onBloodThinners: resolvedThinners,
          patientAge: fields.patientAge,
          emergencyContactPhone: fields.emergencyContactPhone,
          semiPersistentConfirmed,
          nearestHospital,
        },
        recordedAt,
      ),
    [
      outcome.positiveSigns,
      outcome.unsureSigns,
      lastKnownWell,
      lastKnownWellSelectedAt,
      resolvedThinners,
      fields.patientAge,
      fields.emergencyContactPhone,
      semiPersistentConfirmed,
      nearestHospital,
      recordedAt,
    ],
  );

  const doctorShareText = useMemo(() => {
    const abdmLines = [
      `ABHA: ${activeProfile.abhaId || 'None'}`,
      `Blood: ${activeProfile.bloodGroup}`,
      `Thinners: ${resolvedThinners}`,
      `Allergies: ${activeProfile.allergies || 'None noted'}`,
    ];
    if (triageVector && triageVector.category !== 'neuro') {
      abdmLines.push(
        `${triageVector.category.toUpperCase()}: ${triageVector.erBriefingSummary}`,
      );
    }
    return `${shareText}\n${abdmLines.join(' | ')}`;
  }, [activeProfile, resolvedThinners, shareText, triageVector]);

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
      className="clinical-card w-full p-4 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText
            className="h-6 w-6 text-[var(--color-emergency)] shrink-0"
            aria-hidden="true"
          />
          <h2
            id="stroke-passport-heading"
            className="text-[22px] font-bold leading-snug text-[var(--color-text)] m-0"
          >
            {categoryLabel
              ? `${categoryLabel} · ${copy.passport.title}`
              : copy.passport.title}
          </h2>
        </div>

        <button
          type="button"
          aria-pressed={doctorView}
          onClick={() => setDoctorView((prev) => !prev)}
          className="min-h-[48px] inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
        >
          <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {doctorView
              ? m4Passport.flipToPatientCta
              : m4Passport.flipToDoctorCta}
          </span>
        </button>
      </div>

      {doctorView ? (
        <div className="rounded-[22px] border-2 border-[var(--accent-crimson)] bg-[#0F172A] text-[#F8FAFC] p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-extrabold uppercase tracking-widest text-[#FDA4AF]">
              {m4Passport.doctorBannerTitle}
            </span>
            <p className="m-0 text-[14px] text-[#CBD5E1]">
              {m4Passport.doctorBannerSub}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[14px]">
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-[11px] uppercase text-[#94A3B8]">
                {m4Passport.abhaLabel}
              </div>
              <div className="font-mono-telemetry font-bold">
                {activeProfile.abhaId || m4Passport.notLinkedLabel}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-[11px] uppercase text-[#94A3B8]">
                {m4Passport.bloodGroupLabel}
              </div>
              <div className="font-bold">{activeProfile.bloodGroup}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-[11px] uppercase text-[#94A3B8]">
                {m4Passport.thinnersLabel}
              </div>
              <div className="font-bold">{resolvedThinners}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-[11px] uppercase text-[#94A3B8]">
                {m4Passport.allergiesLabel}
              </div>
              <div className="font-bold truncate">
                {activeProfile.allergies || 'None noted'}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 p-3 flex flex-col gap-1 text-[15px]">
            {triageVector && triageVector.category !== 'neuro' ? (
              <>
                <p className="m-0 font-bold text-[#FECDD3]">
                  {triageVector.category.toUpperCase()}:{' '}
                  {triageVector.clinicalFlags.join(', ') ||
                    triageVector.acuityTier}
                </p>
                <p className="m-0 text-[13px] text-[#E2E8F0]">
                  {triageVector.erBriefingSummary}
                </p>
              </>
            ) : (
              <>
                <p className="m-0 font-bold text-[#FECDD3]">
                  {copy.passport.positiveSigns}:{' '}
                  {formatSigns(outcome.positiveSigns, language)}
                </p>
                <p className="m-0 font-semibold text-[#FDE68A]">
                  {copy.passport.unsureSigns}:{' '}
                  {formatSigns(outcome.unsureSigns, language)}
                </p>
              </>
            )}
            <p className="m-0 font-mono-telemetry text-[13px] text-[#E2E8F0]">
              {lkwTimerText}
            </p>
          </div>

          <div className="self-center rounded-2xl bg-[#FFFFFF] p-3 border-2 border-white">
            <QRCodeSVG
              value={doctorShareText}
              size={PASSPORT_LIMITS.qrCodeSizePx}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
              marginSize={PASSPORT_LIMITS.qrMarginSize}
              title={copy.passport.qrAltLabel}
              aria-label={copy.passport.qrAltLabel}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] p-3 flex flex-col gap-2 text-[20px]">
            {triageVector && triageVector.category !== 'neuro' ? (
              <>
                <p className="m-0 font-semibold text-[var(--color-emergency-text)]">
                  {triageVector.category.toUpperCase()}:{' '}
                  <span className="font-bold">
                    {triageVector.clinicalFlags.join(', ') ||
                      triageVector.acuityTier}
                  </span>
                </p>
                <p className="m-0 text-[15px] text-[var(--color-text)]">
                  {triageVector.erBriefingSummary}
                </p>
              </>
            ) : (
              <p className="m-0 font-semibold text-[var(--color-emergency-text)]">
                {copy.passport.positiveSigns}:{' '}
                <span className="font-bold">
                  {formatSigns(outcome.positiveSigns, language)}
                </span>
              </p>
            )}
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
        </>
      )}
    </section>
  );
}
