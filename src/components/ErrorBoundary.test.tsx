// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AMBULANCE_TEL_URI } from '../constants/app';
import { ErrorBoundary } from './ErrorBoundary';

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated render failure');
  }
  return <p>Healthy content</p>;
}

describe('ErrorBoundary', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders fallback with unobstructed tel:108 and recovers on reset', () => {
    const onReset = vi.fn();

    const { rerender } = render(
      <ErrorBoundary language="en" onReset={onReset}>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    const call108 = screen.getByRole('link', { name: 'Call 108 now' });
    expect(call108.getAttribute('href')).toBe(AMBULANCE_TEL_URI);

    rerender(
      <ErrorBoundary language="en" onReset={onReset}>
        <ThrowingChild shouldThrow={false} />
      </ErrorBoundary>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset Screen' }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Healthy content')).toBeTruthy();
  });
});
