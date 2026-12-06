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
    if (
      (url.startsWith('http://') || url.startsWith('https://')) &&
      !url.startsWith('http://localhost:4173')
    ) {
      externalRequests.push(url);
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
  for (const choice of answers) {
    await page.getByRole('button', { name: choice, exact: true }).click();
  }
}

export async function getWhatsAppPayload(page: Page): Promise<string> {
  const link = page.locator('a[href^="https://wa.me/?text="]');
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const encoded = (href ?? '').replace('https://wa.me/?text=', '');
  return decodeURIComponent(encoded);
}
