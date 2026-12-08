import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173';
const OUT_DIR = path.resolve('docs/screenshots');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });

  // Mock geolocation denial cleanly so screenshots show the denied-GPS
  // fallback with bundled Pune hospitals and a Retry GPS button.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: (_success, error) => {
          error?.({
            code: 1,
            message: 'denied',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          });
        },
      },
      configurable: true,
    });
  });

  const page = await context.newPage();

  try {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    // 1. Wizard English
    await page.screenshot({
      path: path.join(OUT_DIR, 'wizard-en.png'),
      fullPage: false,
    });

    // 2. Wizard Hindi
    await page.locator('header nav button').nth(1).click();
    await page.screenshot({
      path: path.join(OUT_DIR, 'wizard-hi.png'),
      fullPage: false,
    });

    // 3. Wizard Marathi
    await page.locator('header nav button').nth(2).click();
    await page.screenshot({
      path: path.join(OUT_DIR, 'wizard-mr.png'),
      fullPage: false,
    });

    // Switch back to English and complete 5 steps to Escalation
    await page.locator('header nav button').nth(0).click();
    for (const answer of ['Yes', 'Not Sure', 'No', 'Yes', 'No']) {
      await page.getByRole('button', { name: answer, exact: true }).click();
    }

    await page
      .getByRole('heading', { level: 1, name: 'Emergency Stroke Escalation' })
      .waitFor({ state: 'visible' });

    // 4. Escalation top (alert summary + sticky 108)
    await page.screenshot({
      path: path.join(OUT_DIR, 'escalation-en.png'),
      fullPage: false,
    });

    // 5. Hospital finder (Pune selected via city chip)
    await page
      .getByRole('button', { name: 'Pune' })
      .first()
      .click();
    await page
      .locator('section[aria-labelledby="hospital-finder-heading"]')
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(OUT_DIR, 'hospitals-en.png'),
      fullPage: false,
    });

    // 6. Stroke Passport + QR
    await page.getByRole('button', { name: 'Within 30 mins' }).click();
    await page.locator('#passport-patient-age').fill('64');
    await page
      .locator(
        'section[aria-labelledby="stroke-passport-heading"] svg[height="180"]',
      )
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(OUT_DIR, 'passport-en.png'),
      fullPage: false,
    });

    // 7. Monitor screen (all No)
    await page.getByRole('button', { name: 'Start Over' }).click();
    for (let i = 0; i < 5; i += 1) {
      await page.getByRole('button', { name: 'No', exact: true }).click();
    }
    await page.locator('#monitor-screen-heading').waitFor({ state: 'visible' });
    await page.screenshot({
      path: path.join(OUT_DIR, 'monitor-en.png'),
      fullPage: false,
    });

    console.log(`Saved 7 screenshots to ${OUT_DIR}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
