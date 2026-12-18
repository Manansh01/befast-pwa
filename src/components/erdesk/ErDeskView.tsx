import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Hospital,
  KeyRound,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { M4_COPY } from '../../data/m4Copy';
import {
  acknowledgeErDeskAlert,
  flagErDeskAlertFalse,
  getErInstituteSession,
  loadErDeskAlerts,
  loginErInstitute,
  logoutErInstitute,
  type ErDeskAlertItem,
  type ErInstituteSession,
} from '../../services/syncEngine';
import type { Language } from '../../types/stroke';

const BAY_OPTIONS = ['Resus-1', 'Cath-Bay', 'Stroke-CT', 'Trauma-Bay'] as const;

export interface ErDeskViewProps {
  language: Language;
  onExit: () => void;
}

export function ErDeskView({ language, onExit }: ErDeskViewProps) {
  const copy = M4_COPY[language].erDesk;
  const [alerts, setAlerts] = useState<ErDeskAlertItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedBayById, setSelectedBayById] = useState<
    Record<string, string>
  >({});
  const [instituteSession, setInstituteSession] =
    useState<ErInstituteSession | null>(() => getErInstituteSession());
  const [instituteIdInput, setInstituteIdInput] = useState<string>('');
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const loadSeqRef = useRef<number>(0);

  const refreshQueue = useCallback(async () => {
    if (!getErInstituteSession()) {
      loadSeqRef.current += 1;
      setInstituteSession(null);
      setAlerts([]);
      return;
    }
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setActionError(null);
    try {
      const items = await loadErDeskAlerts();
      if (seq !== loadSeqRef.current) return;
      if (!getErInstituteSession()) {
        setInstituteSession(null);
        setAlerts([]);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      setAlerts(items);
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!instituteSession) {
      return;
    }
    const seq = ++loadSeqRef.current;
    let cancelled = false;
    void loadErDeskAlerts().then((items) => {
      if (cancelled || seq !== loadSeqRef.current) return;
      if (!getErInstituteSession()) {
        setInstituteSession(null);
        setAlerts([]);
        return;
      }
      setAlerts(items);
    });
    return () => {
      cancelled = true;
    };
  }, [instituteSession]);

  const handleAcknowledge = async (alertId: string) => {
    if (!instituteSession) return;
    setActionError(null);
    const bay = selectedBayById[alertId] ?? 'Resus-1';
    const isSimulated = alertId.startsWith('sim-');
    if (!isSimulated) {
      const ok = await acknowledgeErDeskAlert(alertId, bay);
      if (!ok) {
        if (!getErInstituteSession()) {
          setInstituteSession(null);
          setAlerts([]);
          setAuthError('Session expired. Please sign in again.');
          return;
        }
        setActionError('Unable to acknowledge pre-alert. Please try again.');
        return;
      }
    }
    setAlerts((prev) =>
      prev.map((a) =>
        a.alertId === alertId
          ? { ...a, status: 'acknowledged', acknowledgedBay: bay }
          : a,
      ),
    );
  };

  const handleFlagFalse = async (alertId: string) => {
    if (!instituteSession) return;
    setActionError(null);
    const isSimulated = alertId.startsWith('sim-');
    if (!isSimulated) {
      const ok = await flagErDeskAlertFalse(alertId);
      if (!ok) {
        if (!getErInstituteSession()) {
          setInstituteSession(null);
          setAlerts([]);
          setAuthError('Session expired. Please sign in again.');
          return;
        }
        setActionError('Unable to flag false pre-alert. Please try again.');
        return;
      }
    }
    setAlerts((prev) =>
      prev.map((a) =>
        a.alertId === alertId ? { ...a, status: 'flagged_false' } : a,
      ),
    );
  };

  const handleSimulateAlert = () => {
    if (!instituteSession) return;
    loadSeqRef.current += 1;
    const id = `sim-${Date.now().toString(36)}`;
    const sample: ErDeskAlertItem = {
      alertId: id,
      referenceCode: `PRANA-${id.slice(-4).toUpperCase()}`,
      emergencyType: 'neuro',
      acuityTier: 'HYPERACUTE_SPECIALTY',
      cityId:
        instituteSession.cityId && instituteSession.cityId !== 'all'
          ? instituteSession.cityId
          : 'pune',
      targetHospitalName: instituteSession.hospitalId
        ? instituteSession.instituteName
        : 'Ruby Hall Clinic, Sassoon Road',
      clinicalFlags: ['BEFAST_POSITIVE', 'LVO_SUSPECT', 'IVT_WINDOW_OPEN'],
      erBriefingSummary:
        'NEURO EMERGENCY | LVO suspect (Arm+Speech) | LKW 42m (IVT <=4.5h)',
      status: 'dispatched',
      anomalyHoldVerify: false,
      anomalyReasons: [],
      createdAtIso: new Date().toISOString(),
      source: 'local_outbox',
    };
    setAlerts((prev) => [sample, ...prev]);
  };

  const handleInstituteLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setActionError(null);
    try {
      const res = await loginErInstitute(instituteIdInput, passcodeInput);
      if (!res.ok || !res.session) {
        setAuthError(res.error ?? 'Invalid Institute ID or passcode');
        return;
      }
      setPasscodeInput('');
      setInstituteSession(res.session);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleInstituteLogout = () => {
    loadSeqRef.current += 1;
    logoutErInstitute();
    setInstituteSession(null);
    setAlerts([]);
    setActionError(null);
    setAuthError(null);
  };

  return (
    <section
      aria-labelledby="er-desk-heading"
      className="w-full flex flex-col gap-4"
    >
      <div className="clinical-card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Hospital
              className="h-6 w-6 text-[var(--accent-crimson)] shrink-0"
              aria-hidden="true"
            />
            <div>
              <h1
                id="er-desk-heading"
                className="m-0 text-[20px] font-extrabold text-[var(--text-primary)]"
              >
                {copy.title}
              </h1>
              <p className="m-0 text-[13px] text-[var(--text-secondary)]">
                {copy.subtitle}
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[var(--tint-teal-bg)] px-3 py-1 text-[12px] font-bold text-[var(--tint-teal-fg)]">
            {instituteSession
              ? `${instituteSession.instituteName} (${instituteSession.instituteId})`
              : copy.adminBadge}
          </span>
        </div>

        {instituteSession ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
            <span className="text-[13px] font-bold text-[var(--tint-teal-fg)]">
              Live ER DB Connected · {instituteSession.instituteName} (
              {instituteSession.cityId})
            </span>
            <button
              type="button"
              onClick={handleInstituteLogout}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-[13px] font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleInstituteLogin(e)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-col gap-2.5"
          >
            <div className="flex items-center gap-2 text-[14px] font-extrabold text-[var(--text-primary)]">
              <KeyRound
                className="h-4 w-4 text-[var(--tint-teal-fg)] shrink-0"
                aria-hidden="true"
              />
              <span>Institute ER Desk Login</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                autoComplete="username"
                value={instituteIdInput}
                onChange={(e) => setInstituteIdInput(e.target.value)}
                placeholder="Institute ID (e.g. RUBY-PUN-01)"
                aria-label="Institute Login ID"
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[15px] font-semibold text-[var(--text-primary)]"
              />
              <input
                type="password"
                autoComplete="current-password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Institute Passcode"
                aria-label="Institute Passcode"
                className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[15px] font-semibold text-[var(--text-primary)]"
              />
            </div>
            {authError && (
              <p
                role="alert"
                className="m-0 text-[13px] font-bold text-[var(--accent-crimson)]"
              >
                {authError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] text-[var(--text-secondary)]">
                IDs: <code>RUBY-PUN-01</code> / <code>KEM-MUM-01</code> /{' '}
                <code>PRANA-ER-DEMO</code>
              </span>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  {copy.backToCitizenCta}
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="min-h-[48px] rounded-xl bg-[var(--tint-teal-fg)] px-4 py-2 text-[14px] font-extrabold text-white cursor-pointer"
                >
                  {authLoading ? 'Signing in…' : 'Sign In to Live ER DB'}
                </button>
              </div>
            </div>
          </form>
        )}

        {instituteSession && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshQueue()}
              disabled={loading}
              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.refreshCta}</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateAlert}
              className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] px-3.5 py-2 text-[14px] font-bold text-[var(--accent-crimson)] cursor-pointer"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.simulatePreAlertCta}</span>
            </button>

            <button
              type="button"
              onClick={onExit}
              className="min-h-[48px] rounded-xl bg-[var(--text-primary)] px-3.5 py-2 text-[14px] font-bold text-[var(--bg-surface)] cursor-pointer ml-auto"
            >
              {copy.backToCitizenCta}
            </button>
          </div>
        )}

        {instituteSession && actionError && (
          <p
            role="alert"
            className="m-0 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--tint-crimson-bg)] px-3 py-2 text-[13px] font-bold text-[var(--accent-crimson)]"
          >
            {actionError}
          </p>
        )}
      </div>

      {!instituteSession ? null : alerts.length === 0 ? (
        <div className="clinical-card p-5 flex flex-col gap-1.5 text-center">
          <p className="m-0 text-[18px] font-bold text-[var(--text-primary)]">
            {copy.emptyTitle}
          </p>
          <p className="m-0 text-[14px] text-[var(--text-secondary)]">
            {copy.emptyBody}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {alerts.map((alert) => {
            const bay = selectedBayById[alert.alertId] ?? 'Resus-1';
            const isAck = alert.status === 'acknowledged';
            const isFalse = alert.status === 'flagged_false';

            return (
              <article
                key={alert.alertId}
                className="clinical-card p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-telemetry rounded-full bg-[var(--tint-crimson-bg)] px-3 py-1 text-[13px] font-extrabold text-[var(--accent-crimson)]">
                    {alert.referenceCode} · {alert.emergencyType.toUpperCase()}
                  </span>
                  <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                    {alert.acuityTier}
                  </span>
                </div>

                {alert.anomalyHoldVerify && (
                  <p className="m-0 inline-flex items-center gap-2 rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--color-unsure-soft)] px-3 py-2 text-[13px] font-extrabold text-[var(--color-unsure-text)]">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{copy.anomalyBadge}</span>
                  </p>
                )}

                <p className="m-0 text-[16px] font-extrabold text-[var(--text-primary)]">
                  {alert.targetHospitalName} ({alert.cityId})
                </p>

                <p className="m-0 font-mono-telemetry text-[13px] text-[var(--text-secondary)] break-words">
                  {alert.erBriefingSummary}
                </p>

                {alert.clinicalFlags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {alert.clinicalFlags.map((flag) => (
                      <span
                        key={flag}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--text-primary)]"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}

                {isAck ? (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-[var(--tint-teal-bg)] px-3 py-2 text-[14px] font-bold text-[var(--tint-teal-fg)]">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {copy.statusAcknowledged} ({alert.acknowledgedBay ?? bay})
                    </span>
                  </div>
                ) : isFalse ? (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-unsure-soft)] px-3 py-2 text-[14px] font-bold text-[var(--color-unsure-text)]">
                    <ShieldAlert
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{copy.statusFlaggedFalse}</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 pt-1">
                    <label className="flex items-center justify-between gap-2 text-[14px] font-bold text-[var(--text-primary)]">
                      <span>{copy.acknowledgeBayLabel}</span>
                      <select
                        value={bay}
                        onChange={(e) =>
                          setSelectedBayById((prev) => ({
                            ...prev,
                            [alert.alertId]: e.target.value,
                          }))
                        }
                        className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[14px] text-[var(--text-primary)]"
                      >
                        {BAY_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleAcknowledge(alert.alertId)}
                        className="min-h-[48px] rounded-xl bg-[var(--accent-emerald)] px-4 py-2 text-[15px] font-extrabold text-white cursor-pointer"
                      >
                        {copy.acknowledgeCta}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFlagFalse(alert.alertId)}
                        className="min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-[14px] font-bold text-[var(--accent-crimson)] cursor-pointer"
                      >
                        {copy.flagFalseCta}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
