import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  CreditCard,
  Hospital,
  Moon,
  Scale,
  Shield,
  ShieldCheck,
  Sun,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import { I18N } from '../../data/i18n';
import { PRANA_COPY } from '../../data/pranaCopy';
import type { ThemeMode } from '../../hooks/useTheme';
import type { BloodGroup, MedicalProfile } from '../../types/passport';
import type { CallerSessionState } from '../../types/prealert';
import type { BloodThinnerStatus, Language } from '../../types/stroke';
import { sanitizeAbhaId } from '../../utils/medicalProfile';

const LANGUAGES: readonly Language[] = ['en', 'hi', 'mr'];
const BLOOD_GROUPS: readonly BloodGroup[] = [
  'O+',
  'O-',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'unknown',
];

export interface SettingsSheetProps {
  language: Language;
  theme: ThemeMode;
  hapticsEnabled: boolean;
  hapticsSupported: boolean;
  reducedMotion: boolean;
  voiceCoachDefault: boolean;
  trainingDemoMode: boolean;
  callerSession: CallerSessionState;
  medicalProfile: MedicalProfile;
  onClose: () => void;
  onLanguageChange: (next: Language) => void;
  onSetTheme: (next: ThemeMode) => void;
  onToggleHaptics: () => void;
  onToggleReducedMotion: () => void;
  onToggleVoiceCoachDefault: () => void;
  onToggleTrainingDemoMode: () => void;
  onSaveMedicalProfile: (next: MedicalProfile) => void;
  onOpenOtpVerify: () => void;
  onSignOutOtp: () => void;
  onOpenWalletCard: () => void;
  onOpenPrivacy: () => void;
  onOpenRights: () => void;
  onOpenErDesk?: (() => void) | undefined;
}

/**
 * Unified Prana 108 Gear Drawer housing theme, language, crisis ergonomics,
 * Training Demo toggle, OTP caller verification status, Personal Medical ID,
 * Privacy/DPDP controls, and Indian Emergency Law access.
 */
export function SettingsSheet({
  language,
  theme,
  hapticsEnabled,
  hapticsSupported,
  reducedMotion,
  voiceCoachDefault,
  trainingDemoMode,
  callerSession,
  medicalProfile,
  onClose,
  onLanguageChange,
  onSetTheme,
  onToggleHaptics,
  onToggleReducedMotion,
  onToggleVoiceCoachDefault,
  onToggleTrainingDemoMode,
  onSaveMedicalProfile,
  onOpenOtpVerify,
  onSignOutOtp,
  onOpenWalletCard,
  onOpenPrivacy,
  onOpenRights,
  onOpenErDesk,
}: SettingsSheetProps) {
  const copy = PRANA_COPY[language];
  const i18n = I18N[language];
  const closeRef = useRef<HTMLButtonElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const [draftProfile, setDraftProfile] =
    useState<MedicalProfile>(medicalProfile);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [onClose]);

  const handleSaveProfile = () => {
    onSaveMedicalProfile(draftProfile);
    setSavedNotice(true);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      saveTimerRef.current = null;
    }, 2500);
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
        aria-labelledby="prana-settings-title"
        className="relative z-10 animate-sheet-up w-full max-w-md max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[var(--shadow-elevated)] flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3 min-w-0">
          <h2
            id="prana-settings-title"
            className="m-0 min-w-0 truncate text-[20px] font-extrabold tracking-tight text-[var(--text-primary)]"
          >
            {copy.settings.title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.settings.close}
            className="min-h-[48px] min-w-[48px] shrink-0 inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--color-surface-muted)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Appearance & Language */}
        <div className="flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--color-surface-muted)] p-2.5">
            <span className="pl-1 text-[15px] font-bold text-[var(--text-primary)]">
              {copy.settings.appearance}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => onSetTheme('light')}
                className={`min-h-[48px] min-w-[48px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold cursor-pointer ${
                  theme === 'light'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                    : 'bg-transparent text-[var(--text-secondary)]'
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>{copy.settings.lightTheme}</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => onSetTheme('dark')}
                className={`min-h-[48px] min-w-[48px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                    : 'bg-transparent text-[var(--text-secondary)]'
                }`}
              >
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>{copy.settings.darkTheme}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--color-surface-muted)] p-2.5">
            <span className="pl-1 text-[15px] font-bold text-[var(--text-primary)]">
              {copy.settings.language}
            </span>
            <nav
              aria-label={copy.settings.language}
              className="flex items-center gap-2"
            >
              {LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-label={i18n.languageLabels[code]}
                  aria-pressed={language === code}
                  onClick={() => onLanguageChange(code)}
                  className={`min-h-[48px] min-w-[48px] rounded-xl px-3 py-2 text-[15px] font-bold cursor-pointer ${
                    language === code
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  {i18n.shortLanguageLabels[code]}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Crisis Ergonomics & Training Demo */}
        <div className="flex flex-col gap-2.5">
          <p className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {copy.settings.safetySection}
          </p>

          <button
            type="button"
            role="switch"
            aria-checked={voiceCoachDefault}
            onClick={onToggleVoiceCoachDefault}
            className="w-full min-h-[52px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--text-primary)]">
              <Volume2
                className="h-5 w-5 text-[var(--tint-teal-fg)]"
                aria-hidden="true"
              />
              <span>{copy.settings.voiceCoachDefault}</span>
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[13px] font-bold ${
                voiceCoachDefault
                  ? 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--text-secondary)]'
              }`}
            >
              {voiceCoachDefault ? 'ON' : 'OFF'}
            </span>
          </button>

          {hapticsSupported && (
            <button
              type="button"
              role="switch"
              aria-checked={hapticsEnabled}
              onClick={onToggleHaptics}
              className="w-full min-h-[52px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--text-primary)]">
                <Vibrate
                  className="h-5 w-5 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <span>{copy.settings.haptics}</span>
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[13px] font-bold ${
                  hapticsEnabled
                    ? 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                    : 'bg-[var(--color-surface-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {hapticsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={reducedMotion}
            onClick={onToggleReducedMotion}
            className="w-full min-h-[52px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--text-primary)]">
              <Activity
                className="h-5 w-5 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <span>{copy.settings.reduceMotion}</span>
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[13px] font-bold ${
                reducedMotion
                  ? 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-fg)]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--text-secondary)]'
              }`}
            >
              {reducedMotion ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={trainingDemoMode}
            onClick={onToggleTrainingDemoMode}
            className="w-full min-h-[52px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <span className="flex flex-col">
              <span className="text-[16px] font-semibold text-[var(--text-primary)]">
                {copy.settings.trainingDemo}
              </span>
              <span className="text-[13px] text-[var(--text-secondary)]">
                {copy.settings.trainingDemoHint}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-bold ${
                trainingDemoMode
                  ? 'bg-[var(--color-unsure-soft)] text-[var(--color-unsure-text)]'
                  : 'bg-[var(--color-surface-muted)] text-[var(--text-secondary)]'
              }`}
            >
              {trainingDemoMode ? 'DEMO' : 'LIVE'}
            </span>
          </button>
        </div>

        {/* OTP Caller Verification */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <p className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {copy.settings.accountSection}
          </p>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-5 w-5 shrink-0 ${
                  callerSession.isOtpVerified
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--text-secondary)]'
                }`}
                aria-hidden="true"
              />
              <span className="text-[15px] font-semibold text-[var(--text-primary)]">
                {callerSession.isOtpVerified
                  ? `${copy.settings.otpVerifiedStatus} (${callerSession.maskedPhone ?? ''})`
                  : copy.settings.otpUnverifiedStatus}
              </span>
            </div>

            {callerSession.isOtpVerified ? (
              <button
                type="button"
                onClick={onSignOutOtp}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-[14px] font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                {copy.settings.otpSignOutCta}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenOtpVerify}
                className="min-h-[48px] rounded-xl bg-[var(--text-primary)] px-3.5 py-1.5 text-[14px] font-bold text-[var(--bg-surface)] cursor-pointer"
              >
                {copy.settings.otpOpenCta}
              </button>
            )}
          </div>
        </div>

        {/* Personal Medical ID Editor */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {copy.settings.medicalIdSection}
            </p>
            {medicalProfile.updatedAtIso && (
              <span className="text-[12px] font-bold text-[var(--tint-teal-fg)]">
                {copy.settings.medicalIdSavedBadge}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.fullNameLabel}
              </span>
              <input
                type="text"
                value={draftProfile.fullName}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    fullName: e.target.value,
                  }))
                }
                placeholder={copy.medicalId.fullNamePlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.ageLabel}
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={draftProfile.patientAge}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    patientAge: e.target.value.replace(/\D/g, '').slice(0, 3),
                  }))
                }
                placeholder="64"
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] font-mono-telemetry text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.bloodGroupLabel}
              </span>
              <select
                value={draftProfile.bloodGroup}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    bloodGroup: e.target.value as BloodGroup,
                  }))
                }
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] font-mono-telemetry text-[var(--text-primary)]"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg === 'unknown' ? 'Unknown' : bg}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.thinnersLabel}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    'yes',
                    'no',
                    'unknown',
                  ] as const satisfies readonly BloodThinnerStatus[]
                ).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={draftProfile.onBloodThinners === opt}
                    onClick={() =>
                      setDraftProfile((prev) => ({
                        ...prev,
                        onBloodThinners: opt,
                      }))
                    }
                    className={`min-h-[48px] rounded-xl border text-[15px] font-bold uppercase cursor-pointer ${
                      draftProfile.onBloodThinners === opt
                        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    {i18n.passport.bloodThinnerOptions[opt]}
                  </button>
                ))}
              </div>
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.allergiesLabel}
              </span>
              <input
                type="text"
                value={draftProfile.allergies}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    allergies: e.target.value,
                  }))
                }
                placeholder={copy.medicalId.allergiesPlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.conditionsLabel}
              </span>
              <input
                type="text"
                value={draftProfile.chronicConditions}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    chronicConditions: e.target.value,
                  }))
                }
                placeholder={copy.medicalId.conditionsPlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.abhaLabel}
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={draftProfile.abhaId}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    abhaId: sanitizeAbhaId(e.target.value),
                  }))
                }
                placeholder={copy.medicalId.abhaPlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] font-mono-telemetry text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.iceNameLabel}
              </span>
              <input
                type="text"
                value={draftProfile.emergencyContactName}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    emergencyContactName: e.target.value,
                  }))
                }
                placeholder={copy.medicalId.iceNamePlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {copy.medicalId.icePhoneLabel}
              </span>
              <input
                type="tel"
                inputMode="tel"
                value={draftProfile.emergencyContactPhone}
                onChange={(e) =>
                  setDraftProfile((prev) => ({
                    ...prev,
                    emergencyContactPhone: e.target.value,
                  }))
                }
                placeholder="+9198XXXXXXXX"
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] font-mono-telemetry text-[var(--text-primary)]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleSaveProfile}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--text-primary)] px-4 py-2.5 text-[16px] font-bold text-[var(--bg-surface)] cursor-pointer"
          >
            {savedNotice && <Check className="h-4 w-4" aria-hidden="true" />}
            <span>
              {savedNotice
                ? copy.medicalId.savedFeedback
                : copy.medicalId.saveCta}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenWalletCard}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-[15px] font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.settings.openWalletCardCta}</span>
          </button>
        </div>

        {/* Legal & Privacy Links */}
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {copy.settings.legalSection}
          </p>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="w-full min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[15px] font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <Shield
              className="h-4 w-4 shrink-0 text-[var(--tint-teal-fg)]"
              aria-hidden="true"
            />
            <span>{copy.settings.privacyLink}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRights}
            className="w-full min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[15px] font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <Scale
              className="h-4 w-4 shrink-0 text-[var(--tint-teal-fg)]"
              aria-hidden="true"
            />
            <span>{copy.settings.rightsLink}</span>
          </button>

          {onOpenErDesk && (
            <button
              type="button"
              onClick={onOpenErDesk}
              className="w-full min-h-[48px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[15px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <Hospital
                className="h-4 w-4 shrink-0 text-[var(--accent-crimson)]"
                aria-hidden="true"
              />
              <span>{copy.settings.erDeskLink}</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
