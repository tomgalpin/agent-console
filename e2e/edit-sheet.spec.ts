import { expect, test } from '@playwright/test';
import { approvalCard, press, startAndPark } from './helpers';

test('the edit sheet is a real modal: focus inside, Tab trapped, Esc changes nothing (D-025)', async ({ page }) => {
  await startAndPark(page);
  const edit = approvalCard(page).getByRole('button', { name: 'Edit draft' });
  await press(page, edit);

  const sheet = page.getByRole('dialog', { name: 'Edit the email' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel('Message')).toBeFocused();

  // Tab never reaches the page behind. (Past the last button, Chrome lets focus out to
  // its own toolbar, where the page reports <body>, then cycles back into the sheet.)
  let insideCount = 0;
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const where = await sheet.evaluate((el) =>
      el.contains(document.activeElement) ? 'sheet' : document.activeElement === document.body ? 'browser' : 'page',
    );
    expect(where).not.toBe('page');
    if (where === 'sheet') insideCount++;
  }
  expect(insideCount).toBeGreaterThan(6);

  // Esc closes without changes; the draft is still approvable as it was.
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(approvalCard(page).getByRole('button', { name: 'Send email' })).toBeEnabled();
});

test('saving an edit forces a fresh approval of the new revision (D-018)', async ({ page }) => {
  await startAndPark(page);
  await press(page, approvalCard(page).getByRole('button', { name: 'Edit draft' }));
  const sheet = page.getByRole('dialog', { name: 'Edit the email' });
  await sheet.getByLabel('Message').fill('Hi Maya, a shorter note. Thanks!');
  await sheet.getByRole('button', { name: 'Save changes' }).click();

  // Nothing can be sent while the revision is prepared; focus stays on the card.
  await expect(sheet).toBeHidden();
  await expect(approvalCard(page)).toBeFocused();
  await expect(approvalCard(page).getByRole('button', { name: 'Send email' })).toHaveCount(0);

  // The new revision arrives and must be approved again.
  await expect(approvalCard(page).getByRole('button', { name: 'Send email' })).toBeEnabled();
  await expect(approvalCard(page)).toContainText('a shorter note');
});
