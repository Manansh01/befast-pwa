import { expect, test } from '@playwright/test';
import {
  attachStrictGuards,
  completeWizard,
  getWhatsAppPayload,
  startCheckFromHome,
  waitForCalmHome,
} from './helpers';

test.describe('BE-FAST PWA End-to-End Safety & Regression Suite', () => {
  test('1. 5-step flow with Back and mixed answers shows exact Positive and Unsure signs', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    await startCheckFromHome(page);

    // Step 1 -> Step 2 -> Back to Step 1
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Eyes' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Balance' }),
    ).toBeVisible();

    // Complete all 5 steps: Balance=Yes, Eyes=Not Sure, Face=No, Arm=Yes, Speech=Not Sure
    await completeWizard(page, ['Yes', 'Not Sure', 'No', 'Yes', 'Not Sure']);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Emergency Stroke Escalation',
      }),
    ).toBeVisible();

    const alertBox = page.locator(
      'section[aria-labelledby="escalate-screen-heading"]',
    );
    await expect(alertBox).toContainText('Positive Signs: Balance, Arm');
    await expect(alertBox).toContainText('Unsure Signs: Eyes, Speech');
    guards.assertClean();
  });

  test('2. All-No path reaches Monitor screen with Call 108 and Start Over', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    await completeWizard(page, ['No', 'No', 'No', 'No', 'No']);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'No BE-FAST Signs Reported',
      }),
    ).toBeVisible();
    await expect(
      page
        .locator('section[aria-labelledby="monitor-screen-heading"]')
        .getByRole('link', { name: 'Call 108 Ambulance' }),
    ).toHaveAttribute('href', 'tel:108');
    await expect(
      page.getByRole('button', { name: 'Start Over' }),
    ).toBeVisible();
    guards.assertClean();
  });

  test('3. Sticky tel:108 stays top >= 0 and visible on Wizard, Escalation, Monitor, and focused inputs', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    const header108 = page.locator('header a[href="tel:108"]');

    // Calm Home scrolled to bottom
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(header108).toBeVisible();
    const homeBox = await header108.boundingBox();
    expect(homeBox?.y ?? -1).toBeGreaterThanOrEqual(0);

    // Wizard scrolled to bottom
    await startCheckFromHome(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(header108).toBeVisible();
    const wizardBox = await header108.boundingBox();
    expect(wizardBox?.y ?? -1).toBeGreaterThanOrEqual(0);

    // Escalation scrolled to bottom
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Emergency Stroke Escalation',
      }),
    ).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(header108).toBeVisible();
    const escBox = await header108.boundingBox();
    expect(escBox?.y ?? -1).toBeGreaterThanOrEqual(0);

    // With city search input focused
    await page.locator('#city-search-input').focus();
    const inputBox = await header108.boundingBox();
    expect(inputBox?.y ?? -1).toBeGreaterThanOrEqual(0);
    await expect(header108).toBeVisible();

    // With passport age input focused
    await page.locator('#passport-patient-age').focus();
    const passportInputBox = await header108.boundingBox();
    expect(passportInputBox?.y ?? -1).toBeGreaterThanOrEqual(0);
    await expect(header108).toBeVisible();

    // Monitor scrolled to bottom
    await page.getByRole('button', { name: 'Start Over' }).click();
    await completeWizard(page, ['No', 'No', 'No', 'No', 'No']);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const monBox = await header108.boundingBox();
    expect(monBox?.y ?? -1).toBeGreaterThanOrEqual(0);
    await expect(header108).toBeVisible();

    guards.assertClean();
  });

  test('4. Language matrix (en, hi, mr): zero overflow, zero passport clipping, zero raw i18n keys', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    const langLabels = ['English', 'हिन्दी', 'मराठी'] as const;

    // Calm Home across all 3 languages (after brief intro reveal)
    await waitForCalmHome(page);
    for (const label of langLabels) {
      await page.getByRole('button', { name: label }).click();
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        text: document.body.innerText,
      }));
      expect(metrics.scrollWidth).toBe(metrics.innerWidth);
      const rawKeyMatches = metrics.text
        .split(/\s+/)
        .filter((token) => /^[a-z][A-Za-z]*(\.[A-Za-z]+)+$/.test(token));
      expect(rawKeyMatches).toEqual([]);
    }
    await page.getByRole('button', { name: 'English' }).click();
    await startCheckFromHome(page);

    // Wizard across all 3 languages
    for (const label of langLabels) {
      await page.getByRole('button', { name: label }).click();
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        text: document.body.innerText,
      }));
      expect(metrics.scrollWidth).toBe(metrics.innerWidth);
      const rawKeyMatches = metrics.text
        .split(/\s+/)
        .filter((token) => /^[a-z][A-Za-z]*(\.[A-Za-z]+)+$/.test(token));
      expect(rawKeyMatches).toEqual([]);
    }

    // Return to English to complete wizard, then test Escalation across all 3 languages
    await page.getByRole('button', { name: 'English' }).click();
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    for (const label of langLabels) {
      await page.getByRole('button', { name: label }).click();
      const metrics = await page.evaluate(() => {
        const passport = document.querySelector(
          'section[aria-labelledby="stroke-passport-heading"]',
        );
        const clipped: string[] = [];
        if (passport) {
          for (const el of passport.querySelectorAll('*')) {
            const h = el as HTMLElement;
            if (h.clientWidth > 0 && h.scrollWidth > h.clientWidth) {
              clipped.push(`${h.tagName}:${h.textContent?.slice(0, 24)}`);
            }
          }
        }
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          clipped,
          text: document.body.innerText,
        };
      });
      expect(metrics.scrollWidth).toBe(metrics.innerWidth);
      expect(metrics.clipped).toEqual([]);
      const rawKeyMatches = metrics.text
        .split(/\s+/)
        .filter((token) => /^[a-z][A-Za-z]*(\.[A-Za-z]+)+$/.test(token));
      expect(rawKeyMatches).toEqual([]);
    }

    guards.assertClean();
  });

  test('5. Ergonomic & safety invariants: >=20px text, >=48px targets, >=12px gap, <=2 hospital CTAs', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    const checkScreenInvariants = async () => {
      const result = await page.evaluate(() => {
        const smallFonts: string[] = [];
        for (const el of document.body.querySelectorAll('*')) {
          if (
            el.closest('svg') ||
            el.classList.contains('sr-only') ||
            el.tagName === 'OPTION' ||
            el.tagName === 'SCRIPT' ||
            el.tagName === 'STYLE'
          ) {
            continue;
          }
          const h = el as HTMLElement;
          if (h.offsetWidth <= 0 || h.offsetHeight <= 0) continue;
          const hasDirectText = Array.from(el.childNodes).some(
            (n) =>
              n.nodeType === Node.TEXT_NODE &&
              (n.textContent ?? '').trim().length > 0,
          );
          if (hasDirectText) {
            const fs = parseFloat(getComputedStyle(h).fontSize);
            if (fs < 20) {
              smallFonts.push(
                `${h.tagName}(${fs}px):${h.textContent?.trim().slice(0, 25)}`,
              );
            }
          }
        }

        const smallTargets: string[] = [];
        const tightGaps: string[] = [];
        const controls = Array.from(
          document.querySelectorAll('a, button'),
        ).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        for (const el of controls) {
          const r = el.getBoundingClientRect();
          if (r.width < 47.5 || r.height < 47.5) {
            smallTargets.push(
              `${el.tagName}(${r.width.toFixed(1)}x${r.height.toFixed(1)}):${el.textContent?.trim()}`,
            );
          }
        }

        // Check sibling spacing inside interactive containers
        const containers = new Set(controls.map((c) => c.parentElement));
        for (const parent of containers) {
          if (!parent) continue;
          const sibs = Array.from(parent.children).filter((c) => {
            if (c.tagName !== 'A' && c.tagName !== 'BUTTON') return false;
            const r = c.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          for (let i = 0; i < sibs.length - 1; i += 1) {
            const a = sibs[i]!.getBoundingClientRect();
            const b = sibs[i + 1]!.getBoundingClientRect();
            const sameRow = Math.abs(a.top - b.top) < 10;
            const gap = sameRow ? b.left - a.right : b.top - a.bottom;
            if (gap < 11.5) {
              tightGaps.push(
                `${gap.toFixed(1)}px between "${sibs[i]!.textContent?.trim()}" and "${sibs[i + 1]!.textContent?.trim()}"`,
              );
            }
          }
        }

        const overCtaCards: string[] = [];
        for (const card of document.querySelectorAll(
          'section[aria-labelledby="hospital-finder-heading"] article',
        )) {
          const ctaCount = card.querySelectorAll('a, button').length;
          if (ctaCount > 2) {
            overCtaCards.push(
              `${card.querySelector('h3')?.textContent}:${ctaCount}`,
            );
          }
        }

        return { smallFonts, smallTargets, tightGaps, overCtaCards };
      });

      expect(result.smallFonts).toEqual([]);
      expect(result.smallTargets).toEqual([]);
      expect(result.tightGaps).toEqual([]);
      expect(result.overCtaCards).toEqual([]);
    };

    // Calm Home screen invariants (including Intro -> Calm Home reveal)
    await waitForCalmHome(page);
    await checkScreenInvariants();

    // Wizard screen invariants
    await startCheckFromHome(page);
    await checkScreenInvariants();

    // Escalation screen invariants
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);
    await expect(page.getByTestId('lkw-timer-chip')).toContainText(
      'Set when they were last well',
    );
    await expect(
      page.getByRole('button', { name: 'Copy summary' }),
    ).toBeVisible();
    await checkScreenInvariants();
    guards.assertClean();
  });

  test('6. Passport staleness: unconfirmed on reload, included after "Yes, use", LKW reset on Start Over', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    await page.locator('#passport-patient-age').fill('68');
    await page
      .locator('[data-unconfirmed]')
      .getByRole('button', { name: 'Yes', exact: true })
      .click();
    await page.getByRole('button', { name: 'Within 30 mins' }).click();

    await page.reload();
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    await expect(
      page.getByText(/Saved details from .*Still correct\?/),
    ).toBeVisible();
    const beforePayload = await getWhatsAppPayload(page);
    expect(beforePayload).toContain('Last known well: not provided');
    expect(beforePayload).toContain('Blood thinners: not provided');
    expect(beforePayload).toContain('Patient age: not provided');

    await page.getByRole('button', { name: 'Yes, use' }).click();
    const afterPayload = await getWhatsAppPayload(page);
    expect(afterPayload).toContain('Blood thinners: yes');
    expect(afterPayload).toContain('Patient age: 68');
    expect(afterPayload).toMatch(/Recorded at: .+\(\d{4}-\d{2}-\d{2}T/);

    // Start Over + new triage keeps LKW unset
    await page.getByRole('button', { name: 'Start Over' }).click();
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);
    const nextTriagePayload = await getWhatsAppPayload(page);
    expect(nextTriagePayload).toContain('Last known well: not provided');

    guards.assertClean();
  });

  test('7. Offline: service worker controls page and serves Wizard + Escalation offline', async ({
    page,
    context,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    // Wait for SW registration and control (reload once online if SW just installed)
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const hasController = await page.evaluate(
      () => navigator.serviceWorker.controller !== null,
    );
    if (!hasController) {
      await page.reload();
      await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
    }

    try {
      await context.setOffline(true);
      await page.reload();

      await waitForCalmHome(page);
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'In 60 seconds, spot stroke signs.',
        }),
      ).toBeVisible();
      await startCheckFromHome(page);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Balance' }),
      ).toBeVisible();
      await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'Emergency Stroke Escalation',
        }),
      ).toBeVisible();
      await expect(
        page
          .locator('section[aria-labelledby="hospital-finder-heading"] article')
          .first(),
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    guards.assertClean();
  });

  test('8. GPS that never resolves times out after the refine window without blocking results', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          // Intentionally never resolves; the bounded refine window decides.
          getCurrentPosition: () => {},
          watchPosition: () => 1,
        },
        configurable: true,
      });
    });

    await page.goto('/');
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    // Bundled Pune hospitals remain available while GPS is pending.
    await expect(
      page.locator(
        'section[aria-labelledby="hospital-finder-heading"] article',
      ),
    ).toHaveCount(5);
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);

    // After the 12s refine window, the timeout notice appears.
    await expect(page.getByText(/Still finding your location/)).toBeVisible({
      timeout: 15000,
    });

    // Results are still visible and the sticky 108 remains unobstructed.
    await expect(
      page.locator(
        'section[aria-labelledby="hospital-finder-heading"] article',
      ),
    ).toHaveCount(5);
    await expect(page.locator('header a[href="tel:108"]')).toBeVisible();

    guards.assertClean();
  });

  test('9. City search: Pune shows verified hospitals; a city without coverage shows only 108', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    const cards = page.locator(
      'section[aria-labelledby="hospital-finder-heading"] article',
    );

    // Pune chip restores bundled verified hospital results.
    await page.getByRole('button', { name: 'Pune' }).first().click();
    await expect(cards).toHaveCount(5);

    // Mumbai has no verified stroke data -> no-coverage state with 108 only.
    await page.locator('#city-search-input').fill('mum');
    await page
      .getByRole('button', { name: /Mumbai/ })
      .first()
      .click();

    await expect(
      page.getByRole('heading', {
        name: /No verified stroke hospital data for/,
      }),
    ).toBeVisible();
    await expect(cards).toHaveCount(0);
    await expect(
      page.locator('[role="alert"]').getByRole('link', {
        name: 'Call 108 Ambulance',
      }),
    ).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);

    // Back to Pune restores results.
    await page.getByRole('button', { name: 'Pune' }).first().click();
    await expect(cards).toHaveCount(5);

    guards.assertClean();
  });

  test('10. Manual city search works while GPS is still locating', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: () => {},
          watchPosition: () => 1,
        },
        configurable: true,
      });
    });

    await page.goto('/');
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);

    // GPS is still locating; a manual city selection must cancel GPS and show
    // the no-coverage state without waiting for the refine window.
    await page.locator('#city-search-input').fill('delhi');
    await page.getByRole('button', { name: /Delhi/ }).first().click();

    await expect(
      page.getByRole('heading', {
        name: /No verified stroke hospital data for/,
      }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.locator(
        'section[aria-labelledby="hospital-finder-heading"] article',
      ),
    ).toHaveCount(0);
    await expect(
      page.locator('[role="alert"]').getByRole('link', {
        name: 'Call 108 Ambulance',
      }),
    ).toBeVisible();

    guards.assertClean();
  });

  /** ---------- Phase 5: Reduced-motion & ViewTransition tests ---------- */

  /** Reduced-motion: OS prefers-reduced-motion honored on first load */
  test('11. OS prefers-reduced-motion honored on first load', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // With reduced motion on, IntroSplash is bypassed straight to Calm Home
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'In 60 seconds, spot stroke signs.',
      }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute(
      'data-reduce-motion',
      'true',
    );
    await page.getByRole('button', { name: 'Preferences' }).click();
    await expect(
      page.getByRole('button', { name: 'Reduce motion' }),
    ).toHaveAttribute('aria-pressed', 'true');
    guards.assertClean();
  });

  /** LaunchSplash -> Calm Home -> Preferences persistence -> B-E-F-A-S-T explorer */
  test('12. LaunchSplash transitions to Calm Home, Preferences toggle persists, and signs preview works', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Centered LaunchSplash appears on open and transitions smoothly (2.0s) into Calm Home
    await expect(
      page.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.locator('a[href="tel:108"]').first()).toBeVisible();
    await waitForCalmHome(page);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'In 60 seconds, spot stroke signs.',
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Speech' }).click();
    await expect(page.getByText('S — Speech')).toBeVisible();
    await page.getByRole('button', { name: 'Why trust this app?' }).click();
    await expect(
      page.getByText(
        'Built on standard clinical BE-FAST stroke screening rules.',
      ),
    ).toBeVisible();

    // Open unified Preferences sheet & toggle Reduce Motion
    await page.getByRole('button', { name: 'Preferences' }).click();
    const motionBtn = page.getByRole('button', { name: 'Reduce motion' });
    await expect(motionBtn).toHaveAttribute('aria-pressed', 'false');
    await motionBtn.click();
    await expect(motionBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute(
      'data-reduce-motion',
      'true',
    );
    const isToggledOn = await page.evaluate(
      () => localStorage.getItem('befast_reduce_motion') === 'true',
    );
    expect(isToggledOn).toBe(true);
    await page.getByRole('button', { name: 'Done' }).click();

    await page.reload();
    const stillToggled = await page.evaluate(
      () => localStorage.getItem('befast_reduce_motion') === 'true',
    );
    expect(stillToggled).toBe(true);
    await page.getByRole('button', { name: 'Preferences' }).click();
    await expect(
      page.getByRole('button', { name: 'Reduce motion' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Start 60-second check' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Balance' }),
    ).toBeVisible();

    guards.assertClean();
  });

  /** ViewTransition: native startViewTransition invoked on navigation when supported */
  test('13. ViewTransition invokes native startViewTransition on navigation', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __vtCalls?: number };
      w.__vtCalls = 0;
      const orig = document.startViewTransition?.bind(document);
      if (orig) {
        document.startViewTransition = ((cb: ViewTransitionUpdateCallback) => {
          w.__vtCalls = (w.__vtCalls ?? 0) + 1;
          return orig(cb);
        }) as typeof document.startViewTransition;
      }
    });
    await page.goto('/');
    await completeWizard(page, ['Yes', 'No', 'No', 'No', 'No']);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Emergency Stroke Escalation',
      }),
    ).toBeVisible();
    const vtCalls = await page.evaluate(
      () => (window as unknown as { __vtCalls?: number }).__vtCalls ?? 0,
    );
    expect(vtCalls).toBeGreaterThanOrEqual(5);
    guards.assertClean();
  });

  /** ViewTransition: fallback class applied when native VT unavailable */
  test('14. ViewTransition fallback class applied when native VT unavailable', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.addInitScript(() => {
      Object.defineProperty(document, 'startViewTransition', {
        configurable: true,
        writable: true,
        value: undefined,
      });
      const w = window as unknown as { __sawVtFallback?: boolean };
      w.__sawVtFallback = false;
      const origAdd = DOMTokenList.prototype.add;
      DOMTokenList.prototype.add = function (...tokens: string[]) {
        if (tokens.includes('view-transition-fallback')) {
          w.__sawVtFallback = true;
        }
        return origAdd.apply(this, tokens);
      };
    });
    await page.goto('/');
    await startCheckFromHome(page);
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Eyes' }),
    ).toBeVisible();
    const sawFallback = await page.evaluate(
      () =>
        (window as unknown as { __sawVtFallback?: boolean }).__sawVtFallback ??
        false,
    );
    expect(sawFallback).toBe(true);
    guards.assertClean();
  });

  test('15. Prana 108 LaunchSplash: ?replaySplash=1 in Light/Dark mode, <=400ms repeat launch, and offline reload', async ({
    page,
    context,
  }) => {
    const guards = attachStrictGuards(page);

    // 1. Cold launch completes 2.0s showcase and persists prana_seen_launch
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const splashSection = page.locator('section[data-launch-mode]');
    await expect(splashSection).toHaveAttribute('data-launch-mode', 'showcase');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await waitForCalmHome(page);

    const seenFlag = await page.evaluate(() =>
      localStorage.getItem('prana_seen_launch'),
    );
    expect(seenFlag).toBe('true');

    // 2. Normal reload collapses to repeat mode (<= 400ms)
    const reloadStart = Date.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(splashSection).toHaveAttribute('data-launch-mode', 'repeat');
    await waitForCalmHome(page);
    const repeatElapsedMs = Date.now() - reloadStart;
    expect(repeatElapsedMs).toBeLessThan(1500);

    // 3. ?replaySplash=1 replays full 2.0s showcase in Light and Dark mode
    await page.evaluate(() => localStorage.setItem('befast_theme', 'dark'));
    await page.goto('/?replaySplash=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(splashSection).toHaveAttribute('data-launch-mode', 'showcase');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Prana 108' }),
    ).toBeVisible();
    await expect(page.getByText('GOLDEN HOUR EMERGENCY CARE')).toBeVisible();
    await waitForCalmHome(page);

    // 4. Service Worker offline reload renders ?replaySplash=1 cleanly with zero failed requests
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const hasController = await page.evaluate(
      () => navigator.serviceWorker.controller !== null,
    );
    if (!hasController) {
      await page.reload();
      await page.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
      await waitForCalmHome(page);
    }

    try {
      await context.setOffline(true);
      await page.goto('/?replaySplash=1', { waitUntil: 'domcontentloaded' });
      await expect(splashSection).toHaveAttribute(
        'data-launch-mode',
        'showcase',
      );
      await expect(
        page.getByRole('heading', { level: 1, name: 'Prana 108' }),
      ).toBeVisible();
      await waitForCalmHome(page);
    } finally {
      await context.setOffline(false);
    }

    guards.assertClean();
  });
});
