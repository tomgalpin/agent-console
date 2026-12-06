import { expect, test } from '@playwright/test';
import { panel, startAndPark } from './helpers';

test.use({ viewport: { width: 400, height: 860 } });

test('at 400px the panel sits above the agents and nothing scrolls sideways', async ({ page }) => {
  await startAndPark(page);
  const panelBox = await panel(page).boundingBox();
  const agentsBox = await page.getByRole('region', { name: 'Agents' }).boundingBox();
  expect(panelBox && agentsBox && panelBox.y < agentsBox.y).toBe(true);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
});
