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

    // Stub ER Desk login + live feed, then verify login -> Simulate -> Acknowledge flow on /er-desk
    await page.route('**/functions/v1/er-desk', async (route) => {
      const method = route.request().method();
      if (method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            token: 'e2e-er-token-5',
            institute: {
              instituteId: 'PRANA-ER-DEMO',
              hospitalId: null,
              instituteName: 'Prana Demo Regional ER',
              cityId: 'pune',
            },
          }),
        });
        return;
      }
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ alerts: [] }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok' }),
      });
    });

    // Navigate directly to /er-desk console
    await page.goto('/er-desk');
    await skipLaunchAndPrivacy(page);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Prana 108 — Live ER Triage Desk',
      }),
    ).toBeVisible();

    await page.getByLabel('Institute Login ID').fill('PRANA-ER-DEMO');
    await page.getByLabel('Institute Passcode').fill('PranaDemo#108');
    await page.getByRole('button', { name: 'Sign In to Live ER DB' }).click();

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

  test('8. ER Desk keeps cards and queue actions hidden until after Institute Login', async ({
    page,
  }) => {
    const guards = attachStrictGuards(page);
    await page.route('**/functions/v1/er-desk', async (route) => {
      const method = route.request().method();
      if (method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            token: 'e2e-er-token',
            institute: {
              instituteId: 'RUBY-PUN-01',
              hospitalId: 'ruby-hall-sassoon',
              instituteName: 'Ruby Hall Clinic ER',
              cityId: 'pune',
            },
          }),
        });
        return;
      }
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            alerts: [
              {
                alert_id: 'e2e-alert-1',
                reference_code: 'PRANA-E2E01',
                target_hospital_id: 'ruby-hall-sassoon',
                target_hospital_name: 'Ruby Hall Clinic ER',
                city_id: 'pune',
                emergency_type: 'neuro',
                acuity_tier: 'HYPERACUTE_SPECIALTY',
                clinical_flags: ['BEFAST_POSITIVE'],
                er_briefing_summary: 'NEURO EMERGENCY | LKW 35m',
                status: 'dispatched',
                anomaly_hold_verify: false,
                anomaly_reasons: [],
                acknowledged_bay: null,
                created_at: new Date().toISOString(),
              },
            ],
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'acknowledged',
          acknowledgedBay: 'Resus-1',
        }),
      });
    });

    await page.goto('/?shortcut=er-desk', { waitUntil: 'domcontentloaded' });
    await skipLaunchAndPrivacy(page);
    await expect(
      page.getByRole('heading', { level: 1, name: /Live ER Triage Desk/i }),
    ).toBeVisible();

    // Before login: zero alert cards, zero empty queue cards, zero queue buttons
    await expect(page.locator('article')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Simulate Incoming Alert' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Refresh Queue' }),
    ).toHaveCount(0);
    await expect(page.getByText(/No Active Pre-Alerts/i)).toHaveCount(0);

    await page.getByLabel('Institute Login ID').fill('RUBY-PUN-01');
    await page.getByLabel('Institute Passcode').fill('RubyER#108');
    await page.getByRole('button', { name: 'Sign In to Live ER DB' }).click();

    await expect(page.getByText('PRANA-E2E01 · NEURO')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Simulate Incoming Alert' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page.locator('article')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Simulate Incoming Alert' }),
    ).toHaveCount(0);

    guards.assertClean();
  });
});
