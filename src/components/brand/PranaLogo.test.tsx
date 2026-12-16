// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PranaLogo } from './PranaLogo';

describe('PranaLogo', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders pure inline SVG emblem with rounded caps and open lower terminals in mark variant', () => {
    const { container } = render(<PranaLogo variant="mark" size="sm" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 144 120');

    const group = svg?.querySelector('g');
    expect(group?.getAttribute('stroke')).toBe(
      'var(--accent-crimson, #E02438)',
    );
    expect(group?.getAttribute('stroke-linecap')).toBe('round');
    expect(group?.getAttribute('stroke-linejoin')).toBe('round');
    expect(svg?.querySelectorAll('path')).toHaveLength(5);
    expect(container.textContent).toBe('');
  });

  it('renders lockup typography with Prana 108 split and GOLDEN HOUR EMERGENCY CARE subtitle', () => {
    render(
      <PranaLogo
        variant="lockup"
        size="xl"
        headingAs="h1"
        headingId="brand-title"
      />,
    );
    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Prana 108',
    });
    expect(heading.id).toBe('brand-title');
    expect(screen.getByText('GOLDEN HOUR EMERGENCY CARE')).toBeTruthy();
  });

  it('applies GPU-composited stroke animation classes only when animated and animationMode is full', () => {
    const { container, rerender } = render(
      <PranaLogo variant="lockup" size="md" animated animationMode="full" />,
    );
    expect(container.querySelector('.prana-stroke-ecg')).not.toBeNull();
    expect(container.querySelector('.prana-stroke-zero')).not.toBeNull();
    expect(container.querySelector('.prana-stroke-eight')).not.toBeNull();
    expect(container.querySelector('.prana-stroke-heart')).not.toBeNull();
    expect(container.querySelector('.prana-stroke-vee')).not.toBeNull();
    expect(container.querySelector('.prana-emblem-pulse')).not.toBeNull();
    expect(container.querySelector('.prana-wordmark-reveal')).not.toBeNull();

    rerender(
      <PranaLogo variant="lockup" size="lg" animated animationMode="none" />,
    );
    expect(container.querySelector('.prana-stroke-ecg')).toBeNull();
    expect(container.querySelector('.prana-emblem-pulse')).toBeNull();
    expect(container.querySelector('.prana-wordmark-reveal')).toBeNull();
  });
});
