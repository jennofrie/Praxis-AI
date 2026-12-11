import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('renders the NEURAL hero: one h1, nav, panels, looping muted video, no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/cloudfront|media|net::/i.test(m.text()) && errors.push(m.text()));
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toContainText('Evidence-Locked NDIS Reports');
    await expect(page.getByRole('link', { name: 'Create practice' })).toHaveAttribute('href', '/signup');
    await expect(page.getByRole('link', { name: /open workspace/i })).toHaveAttribute('href', '/login');
    for (const id of ['hero', 'reports', 'measures', 'funding', 'compliance']) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    const video = page.locator('video.art');
    await expect(video).toHaveAttribute('muted', '');
    await expect(video).toHaveAttribute('loop', '');
    await expect(video).toHaveAttribute('autoplay', '');
    await expect(video).toHaveAttribute('playsinline', '');
    expect(errors).toEqual([]);
  });

  test('the page never scrolls, and nav links open and close the demo panels', async ({ page, isMobile }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    await expect(page.locator('#measures')).toBeHidden();
    if (isMobile) await page.locator('label.burger').click();
    await page.locator('#product').click(); // the visible glyph span inside the nav link
    await expect(page.locator('#measures')).toBeVisible();
    await page.locator('#measures').getByRole('link', { name: 'Close' }).click();
    await expect(page.locator('#measures')).toBeHidden();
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

  test('captures a full-page screenshot for visual review', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.screenshot({ path: `${process.env.E2E_SHOTS_DIR ?? "test-results"}/landing-${info.project.name}.png`, fullPage: true });
  });
});
