import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { approvalCard, press, problemCard, questionCard, result, settled, startAndPark } from './helpers';

/** WCAG 2.1 A and AA rules, contrast included, on the page as rendered. */
async function scan(page: Page, label: string) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const summary = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary, label).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('empty, waiting on the user, and finished all pass axe', async ({ page }) => {
      await page.goto('/?speed=6');
      await scan(page, 'before a run');

      await startAndPark(page);
      await scan(page, 'three cards waiting');

      await press(page, approvalCard(page).getByRole('button', { name: 'Send email' }));
      await press(page, problemCard(page).getByRole('button', { name: 'Try again' }));
      await press(page, questionCard(page).getByRole('button', { name: /Week of 9 Mar/ }));
      await expect(result(page)).toBeVisible();
      await scan(page, 'result');
    });
  });
}
