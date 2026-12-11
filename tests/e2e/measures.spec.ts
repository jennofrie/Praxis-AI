import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const SHOTS = process.env.E2E_SHOTS_DIR;

test.describe('outcome measures lab', () => {
  test('administer PHQ-9 with item 9 → live safety prompt → result page → risk on participant', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/participants?q=Ethan');
    await page.getByRole('link', { name: /Ethan Brown/ }).click();
    await page.getByRole('link', { name: 'Administer measure' }).click();
    await expect(page).toHaveURL(/\/app\/measures\/new/);
    await page.getByRole('link', { name: /^PHQ-9/ }).click();
    await expect(page.getByText('0 of 9 answered')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save result' })).toBeDisabled();

    const items = page.locator('ol > li fieldset');
    for (let i = 0; i < 8; i++) await items.nth(i).getByText('Several days').click();
    await expect(page.getByText('8 of 9 answered')).toBeVisible();
    await items.nth(8).getByText('Several days').click();
    await expect(page.getByRole('alert').filter({ hasText: 'Item 9 endorsed' })).toBeVisible();
    await expect(page.getByText('9 · Mild')).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/measure-form.png`, fullPage: true });

    await page.getByRole('button', { name: 'Save result' }).click();
    await expect(page.getByText('Result saved and scored.')).toBeVisible();
    await expect(page.getByText('Safety flag raised')).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/measure-result.png`, fullPage: true });

    await page.getByRole('link', { name: 'Open the risk register' }).click();
    await expect(page.getByText('PHQ-9: item 9 endorsed')).toBeVisible();
  });

  test('participant measures tab shows trajectories with reliable-change verdicts', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/participants?q=Maya');
    await page.getByRole('link', { name: /Maya Thompson/ }).click();
    await page.getByRole('navigation', { name: 'Participant sections' }).getByRole('link', { name: /^Measures/ }).click();
    await expect(page.getByText(/Barthel: 55 → 75/)).toBeVisible();
    await expect(page.getByText('Reliable improvement').first()).toBeVisible();
    await expect(page.locator('svg[role="img"]').first()).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/measures-tab.png`, fullPage: true });
  });

  test('a TUG time is entered and banded', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/participants?q=Liam');
    await page.getByRole('link', { name: /Liam/ }).click();
    await page.getByRole('link', { name: 'Administer measure' }).click();
    await expect(page).toHaveURL(/\/app\/measures\/new/);
    await page.getByRole('link', { name: /^TUG/ }).click();
    await page.getByLabel('Time (seconds)').fill('11.8');
    await expect(page.getByText('11.8s · Mostly independent')).toBeVisible();
    await page.getByRole('button', { name: 'Save result' }).click();
    await expect(page.getByText('Result saved and scored.')).toBeVisible();
    await expect(page.getByText(/reliable improvement/i).first()).toBeVisible();
  });
});
