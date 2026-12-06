// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AMBULANCE_TEL_URI } from '../constants/app';
import { EmergencyHeader } from './EmergencyHeader';

describe('EmergencyHeader', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders unobstructed tel:108 link and switches languages cleanly', () => {
    const onLanguageChange = vi.fn();
    render(
      <EmergencyHeader language="en" onLanguageChange={onLanguageChange} />,
    );

    const callLink = screen.getByRole('link', { name: 'Call 108 Ambulance' });
    expect(callLink.getAttribute('href')).toBe(AMBULANCE_TEL_URI);

    const enBtn = screen.getByRole('button', { name: 'English' });
    const hiBtn = screen.getByRole('button', { name: 'हिन्दी' });
    const mrBtn = screen.getByRole('button', { name: 'मराठी' });

    expect(enBtn.getAttribute('aria-pressed')).toBe('true');
    expect(hiBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(hiBtn);
    expect(onLanguageChange).toHaveBeenCalledWith('hi');

    fireEvent.click(mrBtn);
    expect(onLanguageChange).toHaveBeenCalledWith('mr');
  });
});
