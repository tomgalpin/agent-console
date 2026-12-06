import { expect, test } from '@playwright/test';
import { approvalCard, press, problemCard, questionCard, result, startAndPark } from './helpers';

test('a whole run by keyboard keeps focus in place as cards leave (D-030, D-031)', async ({ page }) => {
  await startAndPark(page);

  // Approve: the button is replaced, then the card leaves; focus lands on the card in its place.
  await press(page, approvalCard(page).getByRole('button', { name: 'Send email' }));
  await expect(approvalCard(page)).toHaveCount(0);
  await expect(questionCard(page)).toBeFocused();

  // Retry the last card: focus moves to the card above.
  await press(page, problemCard(page).getByRole('button', { name: 'Try again' }));
  await expect(problemCard(page)).toHaveCount(0);
  await expect(questionCard(page)).toBeFocused();

  // Answer the last question: the panel becomes the Result and focus lands on its heading.
  await press(page, questionCard(page).getByRole('button', { name: /Week of 9 Mar/ }));
  await expect(result(page).getByRole('heading', { name: 'Result', level: 2 })).toBeFocused();
  await expect(page.getByRole('banner')).toContainText('Finished');
  // The cards that held focus are gone, so no agent row stays highlighted for them.
  await expect(page.getByRole('region', { name: 'Agents' }).locator('.card--highlighted')).toHaveCount(0);
});

test('focus is never pulled back after clicking elsewhere', async ({ page }) => {
  await startAndPark(page);
  await approvalCard(page).getByRole('button', { name: 'Send email' }).click();
  await page.getByRole('heading', { name: 'Agents' }).click();
  await expect(approvalCard(page)).toHaveCount(0);
  await expect(questionCard(page)).not.toBeFocused();
});
