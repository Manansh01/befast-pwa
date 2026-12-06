import { TIMINGS_MS } from '../constants/app';

export interface LkwTimerLabels {
  lkwUnsetPrompt: string;
  lkwElapsedLabel: string;
  lkwDurationHoursMins: string;
  lkwDurationMins: string;
}

/**
 * Formats elapsed time since Last Known Well was selected without mutating
 * or persisting any symptom timestamps across episodes.
 */
export function formatElapsedLastKnownWell(
  selectedAt: Date | null,
  nowMs: number,
  labels: LkwTimerLabels,
): string {
  if (selectedAt === null) {
    return labels.lkwUnsetPrompt;
  }
  const elapsedMins = Math.max(
    0,
    Math.floor((nowMs - selectedAt.getTime()) / TIMINGS_MS.minuteInterval),
  );
  const hours = Math.floor(elapsedMins / 60);
  const mins = elapsedMins % 60;
  const formattedDuration =
    hours > 0
      ? labels.lkwDurationHoursMins
          .replace('{h}', String(hours))
          .replace('{m}', String(mins))
      : labels.lkwDurationMins.replace('{m}', String(mins));
  return labels.lkwElapsedLabel.replace('{time}', formattedDuration);
}
