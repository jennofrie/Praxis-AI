import { expect, type Page } from '@playwright/test';

export const DEMO = { email: 'demo@praxis.local', password: 'praxis-demo-2026' };

export function uniqueEmail(prefix = 'e2e'): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@praxis.test`;
}

export async function signUp(page: Page, opts: { email?: string; org?: string; name?: string; discipline?: string } = {}): Promise<string> {
  const email = opts.email ?? uniqueEmail();
  await page.goto('/signup');
  await page.getByLabel('Full name').fill(opts.name ?? 'Robin Tester');
  await page.getByLabel('Discipline').selectOption(opts.discipline ?? 'psychology');
  await page.getByLabel('Practice name').fill(opts.org ?? `E2E Practice ${Date.now()}`);
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password').fill('e2e-Strong-pass-2026');
  await page.getByRole('button', { name: /create practice workspace/i }).click();
  await expect(page).toHaveURL(/\/app/);
  return email;
}

export async function signOut(page: Page): Promise<void> {
  await page.context().clearCookies();
}

export async function signIn(page: Page, email = DEMO.email, password = DEMO.password): Promise<void> {
  await signOut(page);
  await page.goto('/login');
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(/\/app/);
}
