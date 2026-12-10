import { expect, test } from '@playwright/test';
import { signIn, signUp, uniqueEmail } from './helpers';

const SHOTS = process.env.E2E_SHOTS_DIR;

test.describe('deterministic intelligence', () => {
  test('Today ranks the caseload and can widen to the whole practice', async ({ page }) => {
    await signIn(page);
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex');
    const queue = page.locator('ol').first();
    await expect(queue.getByText('Session note overdue')).toBeVisible();
    await expect(queue.getByText(/Maya Thompson/).first()).toBeVisible();
    await expect(page.getByText('AI-processing consent expires in')).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/today.png`, fullPage: true });

    await page.getByRole('tab', { name: 'Practice' }).click();
    await expect(page).toHaveURL(/scope=practice/);
    const first = page.locator('ol').first().locator('li').first();
    await expect(first).toContainText(/risk|Notify/i);
    await expect(page.getByText(/Aisha Rahman/).first()).toBeVisible();
  });

  test('Funding shows over-burn and filters by status', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/funding');
    await expect(page.getByText('Funding across the caseload')).toBeVisible();
    await page.getByRole('link', { name: 'Over-burning' }).click();
    await expect(page.getByRole('link', { name: 'Tom Nguyen' })).toBeVisible();
    await expect(page.getByText(/Runs out/).first()).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/funding.png`, fullPage: true });
  });

  test('Compliance surfaces overdue notes, consent gaps and language in drafts', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/compliance');
    await expect(page.getByText(/Maya Thompson: Session note overdue/)).toBeVisible();
    await expect(page.getByText('“patient”')).toBeVisible();
    await expect(page.getByText(/Grace Kim: No AI-processing consent/)).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/compliance.png`, fullPage: true });
  });

  test('viewing a note is written to the audit log', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/sessions?view=all');
    await page.locator('a[href^="/app/sessions/"]').first().click();
    await page.goto('/app/compliance/audit?entity=sessions');
    await expect(page.getByText('read').first()).toBeVisible();
    await expect(page.getByText('Alex Morgan').first()).toBeVisible();
  });

  test('settings: profile validation, governance rules and adding a colleague who can sign in', async ({ page }) => {
    await signUp(page, { name: 'Pat Admin' });
    await page.goto('/app/settings');
    await page.getByLabel('AHPRA registration').fill('12345');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText(/AHPRA numbers look like/)).toBeVisible();
    await page.getByLabel('AHPRA registration').fill('PSY0001234567');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile saved.')).toBeVisible();

    await page.getByLabel('Note overdue (h)').fill('12');
    await page.getByLabel('Note due (h)').fill('24');
    await page.getByRole('button', { name: 'Save practice settings' }).click();
    await expect(page.getByText('Overdue must be later than due.')).toBeVisible();
    await page.getByLabel('Note overdue (h)').fill('72');
    await page.getByRole('button', { name: 'Save practice settings' }).click();
    await expect(page.getByText('Practice settings saved.')).toBeVisible();

    const email = uniqueEmail('colleague');
    await page.getByLabel('Full name', { exact: true }).last().fill('Jamie Colleague');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Temporary password').fill('temporary-pass-2026');
    await page.getByRole('button', { name: 'Add colleague' }).click();
    await expect(page.getByText(/Jamie Colleague can now sign in/)).toBeVisible();
    await signIn(page, email, 'temporary-pass-2026');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Jamie');
  });
});
