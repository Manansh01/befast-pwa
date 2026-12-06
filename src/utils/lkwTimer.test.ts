import { describe, expect, it } from 'vitest';
import { formatElapsedLastKnownWell } from './lkwTimer';

const LABELS = {
  lkwUnsetPrompt: 'Set when they were last well',
  lkwElapsedLabel: 'Time since last known well: {time}',
  lkwDurationHoursMins: '{h} h {m} min',
  lkwDurationMins: '{m} min',
};

describe('formatElapsedLastKnownWell', () => {
  const baseMs = Date.parse('2026-12-06T10:00:00Z');
  const baseDate = new Date(baseMs);

  it.each([
    {
      name: 'unset returns prompt',
      selectedAt: null,
      nowMs: baseMs,
      expected: 'Set when they were last well',
    },
    {
      name: 'clock skew clamps to 0 min',
      selectedAt: baseDate,
      nowMs: baseMs - 30_000,
      expected: 'Time since last known well: 0 min',
    },
    {
      name: 'under 60 minutes formats minutes only',
      selectedAt: baseDate,
      nowMs: baseMs + 45 * 60_000,
      expected: 'Time since last known well: 45 min',
    },
    {
      name: '60+ minutes formats hours and minutes',
      selectedAt: baseDate,
      nowMs: baseMs + 80 * 60_000,
      expected: 'Time since last known well: 1 h 20 min',
    },
  ])('$name', ({ selectedAt, nowMs, expected }) => {
    expect(formatElapsedLastKnownWell(selectedAt, nowMs, LABELS)).toBe(
      expected,
    );
  });
});
