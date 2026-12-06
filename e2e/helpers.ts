import { expect, type Page } from '@playwright/test';

/** The mock runs on wall-clock time; 6× keeps each test to a few seconds. */
export const FAST = '/?speed=6';

export const panel = (page: Page) => page.getByRole('complementary', { name: /\bneeds? you\b/i });
export const result = (page: Page) => page.getByRole('complementary', { name: 'Result' });
export const card = (page: Page, name: RegExp | string) => page.getByRole('article', { name });

export const approvalCard = (page: Page) => card(page, /^Send this email\?/);
export const questionCard = (page: Page) => card(page, /^Which week/);
export const problemCard = (page: Page) => card(page, 'Research couldn’t finish');

/** Start the default request and wait until all three agents are waiting on the user. */
export async function startAndPark(page: Page, url = FAST) {
  await page.goto(url);
  await page.getByLabel('What should the agents do?').press('Enter');
  await expect(approvalCard(page)).toBeVisible();
  await expect(questionCard(page)).toBeVisible();
  await expect(problemCard(page)).toBeVisible();
}

/** Keyboard only: move focus to a control and press Enter, as Tab + Enter would. */
export async function press(page: Page, locator: ReturnType<Page['getByRole']>) {
  await locator.focus();
  await page.keyboard.press('Enter');
}

/** Wait for the right column's crossfade to finish, so a scan never sees half-faded text. */
export async function settled(page: Page) {
  await expect
    .poll(() => page.locator('.console__side').evaluate((el) => getComputedStyle(el).opacity))
    .toBe('1');
}
