import { useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  PhoneOff,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { M4_COPY } from '../../data/m4Copy';
import {
  submitHospitalOfflineFirst,
  verifyHospitalOfflineFirst,
} from '../../services/syncEngine';
import type {
  EmergencyHospital,
  FacilityTier,
  HospitalVerificationActionType,
} from '../../types/hospital';
import type { Language } from '../../types/stroke';

export interface AddHospitalModalProps {
  language: Language;
  cityId: string;
  districtCode: string;
  stateCode: string;
  defaultLat: number;
  defaultLng: number;
  isOtpVerified: boolean;
  onOpenOtp: () => void;
  onHospitalAdded: (hospital: EmergencyHospital) => void;
  onClose: () => void;
}

export function AddHospitalModal({
  language,
  cityId,
  districtCode,
  stateCode,
  defaultLat,
  defaultLng,
  isOtpVerified,
  onOpenOtp,
  onHospitalAdded,
  onClose,
}: AddHospitalModalProps) {
  const copy = M4_COPY[language].hospitalHub;
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState('108');
  const [tier, setTier] = useState<FacilityTier>('district_secondary');
  const [govtFacility, setGovtFacility] = useState(true);
  const [pmjayEmpaneled, setPmjayEmpaneled] = useState(true);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOtpVerified) {
      onOpenOtp();
      return;
    }
    const cleanName = name.trim();
    const cleanArea = area.trim();
    if (!cleanName || !cleanArea) {
      setErrorMsg(copy.invalidFieldsError);
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const cleanPhone = phone.replace(/[^\d+]/g, '') || '108';
      const res = await submitHospitalOfflineFirst({
        name: cleanName,
        cityId,
        districtCode,
        stateCode,
        area: cleanArea,
        lat: defaultLat,
        lng: defaultLng,
        emergencyPhone: cleanPhone,
        facilityTier: tier,
        govtFacility,
        pmjayEmpaneled,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      const localRecord: EmergencyHospital = {
        id: res.hospitalId ?? `comm-${cityId}-${Date.now().toString(36)}`,
        name: cleanName,
        area: cleanArea,
        cityId,
        districtCode,
        stateCode,
        lat: defaultLat,
        lng: defaultLng,
        emergencyPhone: cleanPhone,
        strokeTier:
          tier === 'tertiary_comprehensive' ? 'comprehensive' : 'primary',
        facilityTier: tier,
        capabilities:
          notes.trim() ||
          'Community submitted — emergency confirmation pending',
        capabilityTags: ['stabilization_basic'],
        govtFacility,
        pmjayEmpaneled,
        hvTrustScore: 45,
        verificationState: 'unverified',
        verified: false,
        dataSource: 'community',
      };
      onHospitalAdded(localRecord);
      setStatusMsg(
        res.status === 'submitted' ? copy.submittedLive : copy.submittedOffline,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-hospital-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-3 sm:p-4"
    >
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Building2
              className="h-5 w-5 text-[var(--accent-crimson)] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="add-hospital-title"
              className="m-0 text-[20px] font-extrabold text-[var(--text-primary)]"
            >
              {copy.addTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.cancelCta}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="m-0 text-[14px] text-[var(--text-secondary)] leading-relaxed">
          {copy.addSubtitle}
        </p>

        {!isOtpVerified ? (
          <div className="rounded-2xl border border-[var(--accent-amber)]/40 bg-[var(--color-unsure-soft)] p-4 flex flex-col gap-3">
            <p className="m-0 text-[16px] font-bold text-[var(--text-primary)]">
              {copy.otpGateTitle}
            </p>
            <p className="m-0 text-[14px] text-[var(--text-secondary)]">
              {copy.otpGateBody}
            </p>
            <button
              type="button"
              onClick={onOpenOtp}
              className="w-full min-h-[48px] rounded-xl bg-[var(--accent-crimson)] px-4 py-2.5 text-[16px] font-bold text-white cursor-pointer"
            >
              {copy.verifyOtpCta}
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1 text-[14px] font-bold text-[var(--text-primary)]">
              <span>{copy.nameLabel}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.namePlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-[14px] font-bold text-[var(--text-primary)]">
              <span>{copy.areaLabel}</span>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={copy.areaPlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[16px] text-[var(--text-primary)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[14px] font-bold text-[var(--text-primary)]">
                <span>{copy.phoneLabel}</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={copy.phonePlaceholder}
                  className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[16px] text-[var(--text-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[14px] font-bold text-[var(--text-primary)]">
                <span>{copy.tierLabel}</span>
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as FacilityTier)}
                  className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] text-[var(--text-primary)]"
                >
                  <option value="tertiary_comprehensive">
                    {copy.tierTertiary}
                  </option>
                  <option value="district_secondary">
                    {copy.tierDistrict}
                  </option>
                  <option value="chc_phc_basic">{copy.tierBasic}</option>
                </select>
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <label className="min-h-[48px] flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={govtFacility}
                  onChange={(e) => setGovtFacility(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>{copy.govtLabel}</span>
              </label>
              <label className="min-h-[48px] flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pmjayEmpaneled}
                  onChange={(e) => setPmjayEmpaneled(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>{copy.pmjayLabel}</span>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[14px] font-bold text-[var(--text-primary)]">
              <span>{copy.notesLabel}</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] text-[var(--text-primary)]"
              />
            </label>

            {errorMsg && (
              <p
                role="alert"
                className="m-0 text-[14px] font-bold text-[var(--accent-crimson)]"
              >
                {errorMsg}
              </p>
            )}
            {statusMsg && (
              <p
                role="status"
                className="m-0 rounded-xl border border-[var(--accent-emerald)]/40 bg-[var(--tint-teal-bg)] px-3 py-2 text-[14px] font-bold text-[var(--tint-teal-fg)]"
              >
                {statusMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] rounded-2xl bg-[var(--accent-crimson)] px-4 py-3 text-[17px] font-extrabold text-white cursor-pointer disabled:opacity-60"
            >
              {copy.submitCta}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export interface VerifyHospitalModalProps {
  language: Language;
  hospitalId: string;
  hospitalName: string;
  isOtpVerified: boolean;
  onOpenOtp: () => void;
  onClose: () => void;
}

export function VerifyHospitalModal({
  language,
  hospitalId,
  hospitalName,
  isOtpVerified,
  onOpenOtp,
  onClose,
}: VerifyHospitalModalProps) {
  const copy = M4_COPY[language].hospitalHub;
  const [proposedPhone, setProposedPhone] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendReport = async (actionType: HospitalVerificationActionType) => {
    if (!isOtpVerified) {
      onOpenOtp();
      return;
    }
    setBusy(true);
    try {
      const cleaned = proposedPhone.replace(/[^\d+]/g, '');
      const res = await verifyHospitalOfflineFirst({
        hospitalId,
        actionType,
        ...(cleaned ? { proposedPhone: cleaned } : {}),
      });
      setFeedback(
        res.status === 'submitted'
          ? copy.verifyDoneLive
          : copy.verifyDoneOffline,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-hospital-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-3 sm:p-4"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-5 w-5 text-[var(--tint-teal-fg)] shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="verify-hospital-title"
                className="m-0 text-[19px] font-extrabold text-[var(--text-primary)]"
              >
                {copy.verifyTitle}
              </h2>
              <p className="m-0 text-[13px] font-semibold text-[var(--text-secondary)]">
                {hospitalName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.cancelCta}
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!isOtpVerified ? (
          <div className="rounded-2xl border border-[var(--accent-amber)]/40 bg-[var(--color-unsure-soft)] p-4 flex flex-col gap-3">
            <p className="m-0 text-[16px] font-bold text-[var(--text-primary)]">
              {copy.otpGateTitle}
            </p>
            <p className="m-0 text-[14px] text-[var(--text-secondary)]">
              {copy.otpGateBody}
            </p>
            <button
              type="button"
              onClick={onOpenOtp}
              className="w-full min-h-[48px] rounded-xl bg-[var(--accent-crimson)] px-4 py-2.5 text-[16px] font-bold text-white cursor-pointer"
            >
              {copy.verifyOtpCta}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <input
              type="tel"
              value={proposedPhone}
              onChange={(e) => setProposedPhone(e.target.value)}
              placeholder={copy.verifyProposedPhonePlaceholder}
              className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendReport('confirm_open')}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--tint-teal-bg)] border border-[var(--accent-emerald)]/40 px-4 py-2.5 text-[15px] font-bold text-[var(--tint-teal-fg)] cursor-pointer"
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>{copy.verifyConfirmOpen}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendReport('report_phone_bad')}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-unsure-soft)] border border-[var(--accent-amber)]/40 px-4 py-2.5 text-[15px] font-bold text-[var(--color-unsure-text)] cursor-pointer"
            >
              <PhoneOff className="h-5 w-5" aria-hidden="true" />
              <span>{copy.verifyPhoneBad}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendReport('report_closed')}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--tint-crimson-bg)] border border-[var(--accent-crimson)]/40 px-4 py-2.5 text-[15px] font-bold text-[var(--accent-crimson)] cursor-pointer"
            >
              <XCircle className="h-5 w-5" aria-hidden="true" />
              <span>{copy.verifyClosed}</span>
            </button>
          </div>
        )}

        {feedback && (
          <p
            role="status"
            className="m-0 rounded-xl border border-[var(--accent-emerald)]/40 bg-[var(--tint-teal-bg)] px-3 py-2 text-[14px] font-bold text-[var(--tint-teal-fg)]"
          >
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
}
