import { I18N } from '../../data/i18n';
import { BEFAST_DOMAINS } from '../../engine/triageEngine';
import type { Language } from '../../types/stroke';

/** Visual 5-segment BE-FAST progress strip with spring-animated fill.
 * Hidden from screen readers (text indicator suffices).
 * Spring fills from left to right as steps are completed.
 * The `progress-done`/`progress-current` classes reference keyframes in src/index.css.
 */
export function BefastProgressBar({
  language,
  currentStepIndex,
}: BefastProgressBarProps) {
  const copy = I18N[language];

  return (
    <div aria-hidden="true" className="grid grid-cols-5 gap-2 w-full">
      {BEFAST_DOMAINS.map((domain, idx) => {
        const letter = copy.befast[domain].letter;
        const isCurrent = idx === currentStepIndex;
        const isDone = idx < currentStepIndex;
        const progressClass = isDone
          ? 'progress-done'
          : isCurrent
          ? 'progress-current'
          : '';

        return (
          <div
            key={domain}
            className={`h-9 rounded-xl border flex items-center justify-center gap-1 text-[20px] font-bold leading-none ${progressClass}`}
          >
            <span>{letter}</span>
            {isDone && (
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  d="M4 10.5l4 4 8-8"
                  strokeDasharray="13"
                  strokeDashoffset={isDone ? '0' : '13'}
                />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Spring progress keyframes defined in src/index.css below. */

/** Spring fill from left: grows the progress bar with a cubic-bezier spring. */
.progress-done {
  animation: spring-fill 450ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  border-color: var(--color-brand);
  background-color: var(--color-brand);
}

/** Current step highlight with subtle spring. */
.progress-current {
  animation: spring-current 300ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  border-color: var(--color-brand);
  background-color: var(--color-brand);
}

/** Spring keyframes in src/index.css:
 *  @keyframes spring-fill { from: width: 0%; to: width: 100%; }
 *  @keyframes spring-current { from: width: 0%; to: width: 100%; }
 */