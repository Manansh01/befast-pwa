import { expect, type Page } from '@playwright/test';

export type WizardChoice = 'Yes' | 'Not Sure' | 'No';

export interface PageGuards {
  assertClean: () => void;
}

export function attachStrictGuards(page: Page): PageGuards {
  const consoleIssues: string[] = [];
  const externalRequests: string[] = [];
  const failedRequests: string[] = [];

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
      if (host !== 'localhost' && host !== '127.0.0.1') {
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

const START_CHECK_RE =
  /Start 60-second check|Resume check|60-सेकंड जांच शुरू करें|जांच जारी रखें|60-सेकंद तपासणी सुरू करा|तपासणी सुरू ठेवा/;
const SKIP_INTRO_RE = /Skip intro|आगे बढ़ें|पुढे जा/;

export async function waitForCalmHome(page: Page): Promise<void> {
  const startButton = page.getByRole('button', { name: START_CHECK_RE });
  await expect(startButton).toBeVisible({ timeout: 8000 });
}

export async function startCheckFromHome(page: Page): Promise<void> {
  const wizardHeading = page.locator('#befast-step-heading');
  if (await wizardHeading.isVisible().catch(() => false)) {
    return;
  }

  const skipBtn = page.getByRole('button', { name: SKIP_INTRO_RE });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click({ timeout: 1000 }).catch(() => {});
  }

  const startButton = page.getByRole('button', { name: START_CHECK_RE });
  await expect(startButton.or(wizardHeading)).toBeVisible({ timeout: 8000 });

  if (await startButton.isVisible().catch(() => false)) {
    await startButton.click();
    await expect(wizardHeading).toBeVisible({ timeout: 5000 });
  }
}

export async function completeWizard(
  page: Page,
  answers: readonly [
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
    WizardChoice,
  ],
): Promise<void> {
  await startCheckFromHome(page);
  const stepHeading = page.locator('#befast-step-heading');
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
  const link = page.locator('a[href^="https://wa.me/?text="]');
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const encoded = (href ?? '').replace('https://wa.me/?text=', '');
  return decodeURIComponent(encoded);
}
