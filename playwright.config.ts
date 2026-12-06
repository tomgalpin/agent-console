import { defineConfig, devices } from '@playwright/test';

/*
 * End-to-end tests (D-032): only what jsdom can't show. Real focus and the native
 * dialog, the no-flash theme script, layout at narrow widths, and an axe scan of
 * the rendered page. The flows themselves are covered faster by the unit suite.
 *
 * Runs twice, because each build hides different bugs:
 * - production: the bundle as handed in (vite preview on 5174)
 * - development: the dev server on 5175, where React's StrictMode mounts every
 *   component twice. The edit sheet once closed itself here and nowhere else.
 * Both bind to 127.0.0.1. --bypass-lock lets them run beside your own dev server on 5173.
 */
const PROD = 'http://127.0.0.1:5174';
const DEV = 'http://127.0.0.1:5175';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'production', use: { ...devices['Desktop Chrome'], baseURL: PROD } },
    { name: 'development', use: { ...devices['Desktop Chrome'], baseURL: DEV } },
  ],
  webServer: [
    {
      command: 'npx vite build --logLevel warn && npx vite preview --host 127.0.0.1 --port 5174 --strictPort',
      url: PROD,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5175 --strictPort --bypass-lock',
      url: DEV,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
