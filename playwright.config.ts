import { defineConfig } from '@playwright/test';

/**
 * Browser verification for the demo flows.
 * Requires the dev servers (`npm run dev`) and seeded demo data.
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'playwright-ui-test.ts',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    headless: true,
    baseURL: 'http://localhost:5678',
    // The PWA service worker proxies API calls, which bypasses page.route().
    // Block it so network delays/stubs in tests are observable.
    serviceWorkers: 'block',
  },
});
