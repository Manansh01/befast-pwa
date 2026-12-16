import { defineConfig } from '@playwright/test';

const PORT = process.env.PW_PORT ?? '4173';
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  workers: 1,
  use: {
    baseURL: BASE_URL,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    video: 'off',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-360x800',
      use: {
        browserName: 'chromium',
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: 'chromium-360x640',
      use: {
        browserName: 'chromium',
        viewport: { width: 360, height: 640 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 120000,
  },
});
