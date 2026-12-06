import { expect, test } from '@playwright/test';
import { approvalCard, press, questionCard, result, startAndPark } from './helpers';

test('a partial result shows at once, and updates after a retry from its banner (D-026)', async ({ page }) => {
  await startAndPark(page);
  await press(page, approvalCard(page).getByRole('button', { name: 'Send email' }));
  await press(page, questionCard(page).getByRole('button', { name: /Week of 9 Mar/ }));

  await expect(result(page).getByText('Partial', { exact: true })).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('partial result');
  // Said once (by the summary), not again by the banner.
  await expect(result(page).getByText(/Partial result\./)).toHaveCount(1);

  await result(page).getByRole('button', { name: 'Try research again' }).click();
  await expect(result(page).getByText('Updated after retry')).toBeVisible();
  await expect(result(page).getByText('Partial', { exact: true })).toHaveCount(0);
  // The retry's receipt is in the past tense, so it is still true now research is done.
  await expect(result(page).getByRole('region', { name: 'What you decided' })).toContainText('Retried research (attempt 2)');
});
