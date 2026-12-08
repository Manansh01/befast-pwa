import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, PhoneCall, RotateCcw } from 'lucide-react';
import { AMBULANCE_TEL_URI } from '../constants/app';
import { I18N } from '../data/i18n';
import type { Language } from '../types/stroke';

interface ErrorBoundaryProps {
  language: Language;
  children: ReactNode;
  onReset?: (() => void) | undefined;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Prevents unexpected UI render exceptions from hiding the emergency 108 call link.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Deliberately avoid console noise or external telemetry (SRL / zero telemetry).
  }

  private handleReset = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = I18N[this.props.language];
    return (
      <section
        role="alert"
        aria-labelledby="error-boundary-heading"
        className="w-full rounded-[24px] border-2 border-[var(--color-emergency)] bg-[var(--color-emergency-soft)] p-4 flex flex-col gap-4 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="h-7 w-7 text-[var(--color-emergency)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <h1
              id="error-boundary-heading"
              className="text-[24px] font-bold leading-tight text-[var(--color-emergency-text)] m-0"
            >
              {copy.errorBoundary.title}
            </h1>
            <p className="text-[20px] font-normal leading-snug text-[var(--color-text)] m-0">
              {copy.errorBoundary.body}
            </p>
          </div>
        </div>

        <a
          href={AMBULANCE_TEL_URI}
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--color-emergency)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-on-solid)] no-underline shadow-sm active:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{copy.handoff.call108NowCta}</span>
        </a>

        <button
          type="button"
          onClick={this.handleReset}
          className="w-full min-h-[56px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4 text-[22px] font-bold leading-tight text-[var(--color-text)] cursor-pointer active:bg-[var(--color-surface-muted)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]"
        >
          <RotateCcw className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{copy.errorBoundary.retryCta}</span>
        </button>
      </section>
    );
  }
}
