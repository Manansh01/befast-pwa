import { expect, type Page } from '@playwright/test';

export type WizardChoice = 'Yes' | 'Not Sure' | 'No';

export interface PageGuards {
  assertClean: () => void;
}

export function attachStrictGuards(page: Page): PageGuards {
  const consoleIssues: string[] = [];
  const externalRequests: string[] = [];
  const failedRequests: string[] = [];

  // Stub configured Supabase URLs offline cleanly so Playwright never sends
  // live network traffic to cloud hosts when .env.local is present.
  void page.route(/https:\/\/[^/]+\.supabase\.co\/.*/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        districtCode: 'MH-PUN',
        cursorIso: '2026-12-17T00:00:00.000Z',
        hospitals: [],
      }),
    });
  });

  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      consoleIssues.push(`[console.${type}] ${msg.text()}`);
    }
  });

  page.on('pageerror', (err) => {
    consoleIssues.push(`[pageerror] ${err.message}`);
  });

  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const host = new URL(url).hostname;
      if (
        host !== 'localhost' &&
        host !== '127.0.0.1' &&
        !host.endsWith('.supabase.co')
      ) {
        externalRequests.push(url);
      }
    }
  });

  page.on('requestfailed', (req) => {
    failedRequests.push(
      `${req.url()} (${req.failure()?.errorText ?? 'failed'})`,
    );
  });

  return {
    assertClean: () => {
      expect(consoleIssues, 'Console errors/warnings').toEqual([]);
      expect(externalRequests, 'External HTTP requests').toEqual([]);
      expect(failedRequests, 'Failed network requests').toEqual([]);
    },
  };
}

const SKIP_INTRO_RE = /Skip intro|आगे बढ़ें|पुढे जा/;
const ACCEPT_PRIVACY_RE = /I Understand|मैं समझता हूँ|मी समजतो/;

export async function skipLaunchAndPrivacy(page: Page): Promise<void> {
  const skipBtn = page.getByRole('button', { name: SKIP_INTRO_RE });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click({ timeout: 2000 }).catch(() => {});
  }

  const acceptBtn = page.getByRole('button', { name: ACCEPT_PRIVACY_RE });
  if (await acceptBtn.isVisible().catch(() => false)) {
    await acceptBtn.click({ timeout: 2000 }).catch(() => {});
  }
}

export async function waitForPranaHome(page: Page): Promise<void> {
  await skipLaunchAndPrivacy(page);
  await expect(page.locator('#prana-home-title')).toBeVisible({
    timeout: 10000,
  });
}

export async function startNeuroCheckFromHome(page: Page): Promise<void> {
  const stepHeading = page.locator('#prana-wizard-step-title');
  if (await stepHeading.isVisible().catch(() => false)) {
    return;
  }

  await waitForPranaHome(page);
  await page
    .getByRole('button', { name: /Face \/ Speech \/ Balance/i })
    .click();
  await expect(stepHeading).toBeVisible({ timeout: 5000 });
}

export async function completeNeuroWizard(
  page: Page,
  answers: readonly [
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
  ],
): Promise<void> {
  await startNeuroCheckFromHome(page);
  const stepHeading = page.locator('#prana-wizard-step-title');
  for (let i = 0; i < answers.length; i += 1) {
    const prevTitle = await stepHeading.textContent();
    await page.getByRole('button', { name: answers[i]!, exact: true }).click();
    if (i < answers.length - 1) {
      await expect(stepHeading).not.toHaveText(prevTitle ?? '');
    } else {
      await expect(stepHeading).toHaveCount(0);
    }
  }
}

export async function getWhatsAppPayload(page: Page): Promise<string> {
  const link = page.locator(
    'section[aria-labelledby="stroke-passport-heading"] a[href^="https://wa.me/?text="]',
  );
  await expect(link).toBeVisible({ timeout: 5000 });
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const encoded = (href ?? '').replace('https://wa.me/?text=', '');
  return decodeURIComponent(encoded);
}
