import { expect, test } from '@playwright/test';
import { approvalCard, press, questionCard, result, startAndPark } from './helpers';

test('ask the orchestrator mid-run, by keyboard (D-034)', async ({ page }) => {
  await startAndPark(page);
  const chat = page.getByRole('region', { name: 'Ask the orchestrator' });
  await chat.getByLabel('Message the orchestrator').fill('what is drafting doing?');
  await page.keyboard.press('Enter');
  await expect(chat.getByRole('log')).toContainText('Drafting: Waiting for your approval.');
  // Asking never approves anything.
  await expect(approvalCard(page).getByRole('button', { name: 'Send email' })).toBeEnabled();
});

test('refine the request after a result; the first run stays for comparison (D-033)', async ({ page }) => {
  await startAndPark(page);
  await press(page, approvalCard(page).getByRole('button', { name: 'Send email' }));
  await press(page, questionCard(page).getByRole('button', { name: /Week of 9 Mar/ }));
  await expect(result(page)).toBeVisible();

  await press(page, page.getByRole('button', { name: 'Refine request' }));
  const input = page.getByLabel('Refine your request');
  await expect(input).toBeFocused();
  await page.keyboard.type(' Keep it short.');
  await page.keyboard.press('Enter');

  // Focus lands on the new request, and the run starts over.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByText('Your request · refined, run 2')).toBeVisible();
  await press(page, approvalCard(page).getByRole('button', { name: 'Send email' }));
  await press(page, questionCard(page).getByRole('button', { name: /Week of 9 Mar/ }));
  await expect(result(page).getByRole('region', { name: 'Earlier runs' })).toContainText('Run 1');
});
