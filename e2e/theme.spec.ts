import { expect, test } from '@playwright/test';

test.use({ colorScheme: 'light' });

test('a stored dark theme applies before the app loads, with the system set to light (D-011)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agent-console:theme', 'dark'));
  // Block every script request (the bundle, or the dev server's modules): only
  // index.html and its inline script run.
  await page.route('**/*', (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()));
  page.on('pageerror', () => {});
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  // Proof the app itself never ran: React would have filled #root.
  expect(await page.locator('#root').innerHTML()).toBe('');
});

test('with the app loaded, the page is painted dark and the toggle switches it', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('agent-console:theme', 'dark');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/');
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await bg()).toBe('rgb(23, 21, 19)');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  expect(await bg()).toBe('rgb(246, 244, 239)');
  await page.reload();
  expect(await bg()).toBe('rgb(246, 244, 239)');
});
