import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('renders one h1, working anchors and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    // The headline types itself out; its accessible name is the full sentence from the first frame.
    await expect(page.locator('h1')).toHaveAttribute('aria-label', 'your notes, become the report.');
    await expect(page.getByRole('link', { name: /start a practice workspace/i }).first()).toHaveAttribute('href', '/signup');
    for (const id of ['spade-hero', 'reports', 'measures', 'funding', 'compliance', 'safety']) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  });

  test('has no horizontal overflow', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('reliable-change explorer reflects the real scoring engine', async ({ page }) => {
    await page.goto('/#measures');
    await page.waitForLoadState('networkidle'); // interact only after hydration
    const verdict = page.locator('#measures [aria-live]');
    await expect(verdict).toContainText('Within measurement error');
    await page.locator('#ce-latest').fill('9');
    await expect(verdict).toContainText('Reliable and clinically significant improvement');
    await page.getByRole('tab', { name: 'TUG' }).click();
    await expect(verdict).toContainText('Reliable improvement');
  });

  test('funding simulator projects exhaustion when the pace is too high', async ({ page }) => {
    await page.goto('/#funding');
    await page.waitForLoadState('networkidle'); // interact only after hydration
    await page.locator('#sim-sessions-per-fortnight').fill('5');
    await expect(page.locator('#funding [aria-live]')).toContainText('Runs out 18 October');
    await page.locator('#sim-sessions-per-fortnight').fill('3.5');
    await expect(page.locator('#funding [aria-live]')).toContainText('Lasts the plan year');
  });

  test('language guard flags and fixes terminology live', async ({ page }) => {
    await page.goto('/#compliance');
    await page.waitForLoadState('networkidle'); // interact only after hydration
    const input = page.locator('#lint-input');
    await input.fill('The patient made significant progress.');
    await expect(page.getByText('“patient”')).toBeVisible();
    await page.getByRole('button', { name: 'Apply' }).first().click();
    await expect(input).toHaveValue('The participant made significant progress.');
    await input.fill('Sam made progress, from 5 prompts to 2.');
    await expect(page.getByText(/Clean\. Person-first/)).toBeVisible();
  });

  test('service pills open the chosen workspace area after sign-in', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Outcome measures' }).click();
    await expect(page.getByRole('button', { name: 'Outcome measures' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Ready to open: Outcome measures')).toBeVisible();
    await page.getByRole('button', { name: /let.s go/i }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fmeasures%2Fnew/);
  });

  test('captures a full-page screenshot for visual review', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.screenshot({ path: `${process.env.E2E_SHOTS_DIR ?? "test-results"}/landing-${info.project.name}.png`, fullPage: true });
  });
});
