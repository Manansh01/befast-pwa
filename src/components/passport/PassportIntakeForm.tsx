import { AlertCircle } from 'lucide-react';
import { PASSPORT_LIMITS } from '../../constants/app';
import { I18N } from '../../data/i18n';
import type {
  BloodThinnerStatus,
  Language,
  SemiPersistentPassportFields,
} from '../../types/stroke';

const BLOOD_THINNER_OPTIONS: readonly BloodThinnerStatus[] = [
  'yes',
  'no',
  'unknown',
];

interface PassportIntakeFormProps {
  language: Language;
  fields: SemiPersistentPassportFields;
  showSavedBanner: boolean;
  bannerMessage: string;
  semiPersistentConfirmed: boolean;
  onConfirmSaved: () => void;
  onClearSaved: () => void;
  onBloodThinnerChange: (status: BloodThinnerStatus) => void;
  onAgeChange: (ageDigits: string) => void;
  onPhoneChange: (phone: string) => void;
}

/**
 * Semi-persistent intake fields (blood thinners, age, family contact) gated
 * behind reload confirmation so stale patient history cannot leak silently.
 */
export function PassportIntakeForm({
  language,
  fields,
  showSavedBanner,
  bannerMessage,
  semiPersistentConfirmed,
  onConfirmSaved,
  onClearSaved,
  onBloodThinnerChange,
  onAgeChange,
  onPhoneChange,
}: PassportIntakeFormProps) {
  const copy = I18N[language];

  return (
    <>
      {showSavedBanner && (
        <div
          role="region"
          aria-label={bannerMessage}
          className="rounded-2xl border border-[var(--color-unsure)]/45 bg-[var(--color-unsure-soft)] p-3.5 flex flex-col gap-3"
        >
          <p className="text-[20px] font-bold leading-snug text-[var(--color-unsure-text)] m-0 break-words">
            {bannerMessage}
          </p>
          <div className="flex flex-wrap w-full items-stretch gap-3">
            <button
              type="button"
              onClick={onConfirmSaved}
              className="flex-1 basis-[120px] min-w-0 min-h-[48px] rounded-2xl bg-[var(--color-text)] px-3 py-2 text-[20px] font-bold leading-tight text-[var(--color-surface)] break-words cursor-pointer active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
            >
              {copy.passport.confirmUseSavedCta}
            </button>
            <button
              type="button"
              onClick={onClearSaved}
              className="flex-1 basis-[96px] min-w-0 min-h-[48px] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-bold leading-tight text-[var(--color-text)] break-words cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
            >
              {copy.passport.clearBannerCta}
            </button>
          </div>
        </div>
      )}

      {!semiPersistentConfirmed && (
        <p
          role="status"
          className="inline-flex items-start gap-2 rounded-2xl border border-[var(--color-emergency)]/45 bg-[var(--color-emergency-soft)] px-3 py-2 text-[20px] font-semibold leading-snug text-[var(--color-emergency-text)] m-0 break-words"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-1" aria-hidden="true" />
          <span>{copy.passport.unconfirmedBadge}</span>
        </p>
      )}

      <div
        data-unconfirmed={!semiPersistentConfirmed ? 'true' : 'false'}
        className={`flex flex-col gap-4 rounded-2xl ${
          !semiPersistentConfirmed
            ? 'border border-dashed border-[var(--color-emergency)]/60 p-3 opacity-90'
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
                  onClick={() => onBloodThinnerChange(option)}
                  className={`flex-1 basis-[88px] min-w-0 min-h-[48px] rounded-2xl border px-2 py-2 text-[20px] font-bold leading-tight break-words whitespace-normal text-center cursor-pointer transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)] ${
                    isSelected
                      ? 'border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-surface)] shadow-sm'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:border-[var(--color-border)]'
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
            maxLength={PASSPORT_LIMITS.maxAgeDigits}
            placeholder={copy.passport.patientAgePlaceholder}
            value={fields.patientAge}
            onChange={(event) => {
              onAgeChange(event.target.value.replace(/[^\d]/g, ''));
            }}
            className="w-full min-h-[48px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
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
            maxLength={PASSPORT_LIMITS.maxPhoneInputChars}
            placeholder={copy.passport.familyContactPlaceholder}
            value={fields.emergencyContactPhone}
            onChange={(event) => onPhoneChange(event.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[20px] font-medium text-[var(--color-text)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-emergency)]"
          />
        </div>
      </div>
    </>
  );
}
