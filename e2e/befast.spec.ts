import { expect, test } from '@playwright/test';
import {
  attachStrictGuards,
  completeNeuroWizard,
  getWhatsAppPayload,
  skipLaunchAndPrivacy,
  startNeuroCheckFromHome,
  waitForPranaHome,
} from './helpers';

test.describe('Prana 108 — Golden Hour Emergency Care E2E Suite', () => {
  test('1. LaunchSplash, Privacy Notice, Theme Switch & Multi-Language (en, hi, mr) Zero Overflow', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/?replaySplash=1', { waitUntil: 'domcontentloaded' });

    const splashSection = page.locator('section[data-launch-mode]');
    await expect(splashSection).toHaveAttribute('data-launch-mode', 'showcase');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await waitForPranaHome(page);
    await expect(page.locator('a[href="tel:108"]').first()).toBeVisible();

    // Open Settings & test Dark theme + en/hi/mr zero horizontal overflow
    await page.getByRole('button', { name: 'Settings and Medical ID' }).click();
    await page.getByRole('button', { name: 'Graphite' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    for (const label of ['English', 'हिन्दी', 'मराठी'] as const) {
      await page.getByRole('button', { name: label }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBe(0);
    }

    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: 'Daylight' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    guards.assertClean();
  });

  test('2. 7-step Neuro triage (Yes & All-No Monitor) keeps tel:108 unobstructed everywhere', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');

    await startNeuroCheckFromHome(page);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Eyes (E)' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    ).toBeVisible();

    // Complete with positive signs -> Emergency Escalation
    await completeNeuroWizard(page, [
      'Yes',
      'No',
      'Yes',
      'No',
      'Not Sure',
      'No',
      'No',
    ]);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Stroke & Brain (BE-FAST)',
      }),
    ).toBeVisible();
    await expect(page.locator('a[href="tel:108"]').first()).toBeVisible();

    // Start Over -> returns to Balance (B) step -> All No -> Monitor screen
    const startOverBtn = page.getByRole('button', { name: 'Start Over' });
    await startOverBtn.scrollIntoViewIfNeeded();
    await startOverBtn.click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Balance (B)' }),
    ).toBeVisible();
    await completeNeuroWizard(page, ['No', 'No', 'No', 'No', 'No', 'No', 'No']);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'No Critical Red Flags Reported',
      }),
    ).toBeVisible();
    await expect(page.locator('a[href="tel:108"]').first()).toBeVisible();

    guards.assertClean();
  });

  test('3. 108 Script (+112/1033), Family Beacon, Flip-to-Doctor ABDM QR & Passport staleness', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await completeNeuroWizard(page, [
      'Yes',
      'No',
      'No',
      'No',
      'No',
      'No',
      'No',
    ]);

    // 108 Dispatcher Call Script Card + secondary national helplines + Family Beacon
    await expect(page.getByText('108 Dispatcher Call Script')).toBeVisible();
    await expect(page.getByRole('link', { name: '112 ERSS' })).toHaveAttribute(
      'href',
      'tel:112',
    );
    await expect(
      page.getByRole('link', { name: '1033 Highway' }),
    ).toHaveAttribute('href', 'tel:1033');
    const beacon = page.getByRole('link', {
      name: 'Send 1-Tap Family Beacon',
    });
    await expect(beacon).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/);

    // Flip-to-Doctor ABDM Clinician View toggle on QR Passport
    await page.getByRole('button', { name: 'Flip to Doctor View' }).click();
    await expect(page.getByText('ER TRIAGE — CLINICIAN VIEW')).toBeVisible();
    await page.getByRole('button', { name: 'Back to Standard View' }).click();
    await expect(page.getByText('ER TRIAGE — CLINICIAN VIEW')).toHaveCount(0);

    // Passport staleness across reload
    await page.locator('#passport-patient-age').fill('64');
    await page
      .locator('[data-unconfirmed]')
      .getByRole('button', { name: 'Yes', exact: true })
      .click();
    await page.getByRole('button', { name: 'Within 30 mins' }).click();

    await page.reload();
    await completeNeuroWizard(page, [
      'Yes',
      'No',
      'No',
      'No',
      'No',
      'No',
      'No',
    ]);

    const beforePayload = await getWhatsAppPayload(page);
    expect(beforePayload).toContain('Blood thinners: not provided');
    expect(beforePayload).toContain('Patient age: not provided');

    await page.getByRole('button', { name: 'Yes, use' }).click();
    const afterPayload = await getWhatsAppPayload(page);
    expect(afterPayload).toContain('Blood thinners: yes');
    expect(afterPayload).toContain('Patient age: 64');

    guards.assertClean();
  });

  test('4. Pan-India 307-city GH-CWR Hospital Hub (Pune/Mumbai coverage & Add Hospital OTP gate)', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/?shortcut=ers');
    await skipLaunchAndPrivacy(page);

    await expect(
      page.getByRole('heading', { level: 2, name: /Nearest/i }),
    ).toBeVisible();

    const cards = page.locator(
      'section[aria-labelledby="hospital-finder-heading"] article',
    );
    expect(await cards.count()).toBeGreaterThanOrEqual(1);

    // Search Mumbai -> Pan-India registry now covers Mumbai (KEM Hospital / District anchors)!
    await page.locator('#city-search-input').fill('mumbai');
    await page
      .getByRole('button', { name: /Mumbai/i })
      .first()
      .click();
    await expect(cards.first()).toBeVisible();

    // Add Hospital CTA prompts Phone OTP cleanly
    await page.getByRole('button', { name: '+ Add / Verify Hospital' }).click();
    await expect(
      page.getByText('Phone OTP Required to Add or Verify'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    guards.assertClean();
  });

  test('5. Symptom Assistant, 110 BPM CPR Coach & /er-desk Live Pre-Alert Console', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await waitForPranaHome(page);

    // Launch Symptom Assistant via Home search bar + Enter
    const symptomInput = page.locator('#home-symptom-input');
    await symptomInput.fill('severe crushing chest pain');
    await symptomInput.press('Enter');
    await expect(
      page.getByRole('heading', { name: /Symptom Assistant/i }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).first().click();

    // Launch Instant 110 BPM CPR Coach
    await page
      .getByRole('button', { name: /Not breathing\? Start CPR now/i })
      .click();
    await expect(page.getByText('110 BPM', { exact: true })).toBeVisible();

    // Navigate directly to /er-desk console
    await page.goto('/er-desk');
    await skipLaunchAndPrivacy(page);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Prana 108 — Live ER Triage Desk',
      }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Simulate Incoming Alert' }).click();
    await expect(
      page.getByText(/Ruby Hall Clinic, Sassoon Road/i),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Acknowledge & Prep Bay' }).click();
    await expect(page.getByText(/Acknowledged \(Resus-1\)/i)).toBeVisible();

    guards.assertClean();
  });

  test('6. Offline PWA: Service Worker serves Prana 108 Home & Triage completely offline', async ({
    page,
    context,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await waitForPranaHome(page);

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
      await waitForPranaHome(page);
    }

    try {
      await context.setOffline(true);
      await page.reload();
      await waitForPranaHome(page);
      await completeNeuroWizard(page, [
        'Yes',
        'No',
        'No',
        'No',
        'No',
        'No',
        'No',
      ]);
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'Stroke & Brain (BE-FAST)',
        }),
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    guards.assertClean();
  });

  test('7. Ergonomic invariants: zero horizontal overflow and >=48px touch targets on Home & Escalation', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.goto('/');
    await waitForPranaHome(page);

    const checkLayout = async () => {
      const result = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const smallTargets: string[] = [];
        for (const el of document.querySelectorAll('a, button')) {
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) continue;
          if (r.width < 47.5 || r.height < 47.5) {
            smallTargets.push(
              `${el.tagName}(${r.width.toFixed(1)}x${r.height.toFixed(1)}):${el.textContent?.trim()}`,
            );
          }
        }
        return { overflow, smallTargets };
      });
      expect(result.overflow).toBe(0);
      expect(result.smallTargets).toEqual([]);
    };

    await checkLayout();
    await completeNeuroWizard(page, [
      'Yes',
      'No',
      'No',
      'No',
      'No',
      'No',
      'No',
    ]);
    await checkLayout();

    guards.assertClean();
  });
});
