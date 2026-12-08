// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://localhost/" }
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HospitalFinder } from './HospitalFinder';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => store.get(key) ?? null,
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => store.delete(key),
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
}

function renderFinder(language: 'en' | 'hi' | 'mr' = 'en') {
  const utils = render(<HospitalFinder language={language} />);
  act(() => {
    vi.advanceTimersByTime(0);
  });
  return utils;
}

function clickFirstCityResult(): void {
  const results = screen.getByRole('list', { name: 'City suggestions' });
  const buttons = within(results).getAllByRole('button');
  fireEvent.click(buttons[0]!);
}

describe('HospitalFinder city search fallback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installMemoryStorage();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      writable: true,
      value: undefined,
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the bundled Pune list first and hides it for a city without coverage', () => {
    renderFinder();

    expect(
      screen.getByText(
        'Showing bundled Pune hospitals — search your city for local results',
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(5);

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search your city' }),
      { target: { value: 'mum' } },
    );
    clickFirstCityResult();

    expect(screen.getByRole('alert').textContent).toContain(
      'No verified stroke hospital data for',
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'Mumbai, Maharashtra',
    );
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(
      screen
        .getByRole('link', { name: 'Call 108 Ambulance' })
        .getAttribute('href'),
    ).toBe('tel:108');
  });

  it('lets the Pune chip restore verified hospital results', () => {
    renderFinder();

    fireEvent.click(screen.getByRole('button', { name: 'Pune' }));

    expect(screen.getByText('Pune, Maharashtra')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(5);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reports no coverage for a selected city to the parent as undefined', () => {
    const onTopHospitalChange = vi.fn();
    render(
      <HospitalFinder
        language="en"
        onTopHospitalChange={onTopHospitalChange}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    onTopHospitalChange.mockClear();

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search your city' }),
      { target: { value: 'chennai' } },
    );
    clickFirstCityResult();

    expect(onTopHospitalChange).toHaveBeenLastCalledWith(undefined);
  });

  it('searches localized city labels in Hindi', () => {
    renderFinder('hi');

    fireEvent.change(screen.getByRole('searchbox', { name: 'अपना शहर खोजें' }), {
      target: { value: 'मुं' },
    });

    const results = screen.getByRole('list', { name: 'शहर सुझाव' });
    expect(
      within(results)
        .getAllByRole('button')
        .some((button) => button.textContent?.includes('मुंबई')),
    ).toBe(true);
  });

  it('shows a friendly empty state for an unmatched query', () => {
    renderFinder();

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Search your city' }),
      { target: { value: 'zzzzzz' } },
    );

    expect(
      screen.getByText('No matching city — try another spelling'),
    ).toBeTruthy();
  });
});
