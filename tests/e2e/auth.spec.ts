import { expect, test } from '@playwright/test';
import { signUp, uniqueEmail } from './helpers';

test.describe('authentication', () => {
  test('protected routes redirect to login and preserve the destination', async ({ page }) => {
    await page.goto('/app/participants');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fparticipants/);
  });

  test('signup validates, creates a workspace, and lands in the app', async ({ page }) => {
    await page.goto('/signup');
    await page.getByRole('button', { name: /create practice workspace/i }).click();
    await expect(page.getByText('Enter your full name.')).toBeVisible();
    await expect(page.getByText('Use at least 12 characters.')).toBeVisible();

    await signUp(page, { name: 'Avery Quinn', org: 'Quinn Psychology' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Avery');
    await expect(page.getByText('Quinn Psychology').first()).toBeVisible();
  });

  test('sign out, then a wrong password is refused and the right one works', async ({ page }) => {
    const email = await signUp(page);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login\?signedOut=1/);
    await expect(page.getByText('You have been signed out.')).toBeVisible();

    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('not-the-password-1');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByText(/not recognised/)).toBeVisible();
    await expect(page.getByText('You have been signed out.')).toBeHidden();

    await page.getByLabel('Password', { exact: true }).fill('e2e-Strong-pass-2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/app$/);
  });

  test('locks sign-in after five failures', async ({ page }) => {
    const email = uniqueEmail('lock');
    await signUp(page, { email });
    await page.getByRole('button', { name: 'Sign out' }).click();
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Work email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill(`wrong-password-${i}`);
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/login')),
        page.getByRole('button', { name: /^sign in$/i }).click(),
      ]);
    }
    await expect(page.getByText(/sign-in is paused for 15 minutes/)).toBeVisible();
  });

  test('a signed-in user visiting /login is sent to the app', async ({ page }) => {
    await signUp(page);
    await page.goto('/login');
    await expect(page).toHaveURL(/\/app$/);
  });

  test('the next parameter cannot redirect off-site', async ({ page }) => {
    const email = await signUp(page);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login?next=//evil.example.com');
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('e2e-Strong-pass-2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/localhost:\d+\/app$/);
  });
});
