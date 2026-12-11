import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const SHOTS = process.env.E2E_SHOTS_DIR;

test.describe('AI layer (offline engine)', () => {
  test('Report Studio: draft → verify → complete placeholders → sign → PDF', async ({ page, request }) => {
    test.setTimeout(90_000);
    await signIn(page);
    await page.goto('/app/participants?q=Maya');
    await page.getByRole('link', { name: /Maya Thompson/ }).click();
    await page.getByRole('link', { name: 'Draft report' }).click();
    await expect(page).toHaveURL(/reports\/new\?participant=/);
    await page.getByText('Progress report', { exact: true }).click();
    await page.getByRole('button', { name: 'Draft report' }).click();
    await expect(page.getByText('Draft ready for your review')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Needs attention')).toBeVisible();
    await expect(page.getByText(/placeholder.*still to complete/)).toBeVisible();
    await expect(page.locator('button', { hasText: /^S0$/ }).first()).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/report-draft.png`, fullPage: true });

    // Complete the recommendations placeholder and save.
    await page.getByRole('button', { name: 'Edit Recommendations' }).click();
    await page.getByRole('textbox', { name: 'Recommendations text' }).fill(
      'Continue weekly occupational therapy and physiotherapy to consolidate independent showering and safe transfers. Review the attainment scales at the next plan reassessment.',
    );
    // Also introduce a hallucinated figure to prove the verifier catches it.
    await page.getByRole('button', { name: 'Edit Summary' }).click();
    const summary = page.getByRole('textbox', { name: 'Summary text' });
    const original = await summary.inputValue();
    await summary.fill(`${original} Barthel reached 99 [S0].`);
    await page.getByRole('button', { name: 'Save and re-verify' }).click();
    await expect(page.getByText(/figures not found in the cited evidence/)).toBeVisible();

    await page.getByRole('button', { name: 'Edit Summary' }).click();
    await page.getByRole('textbox', { name: 'Summary text' }).fill(original);
    await page.getByRole('button', { name: 'Save and re-verify' }).click();
    await expect(page.getByText('Ready to sign')).toBeVisible();
    await page.getByText(/I have reviewed this report in full/).click();
    await page.getByRole('button', { name: 'Sign report' }).click();
    await expect(page.getByText('Signed. This version is locked and ready to export.')).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/report-signed.png`, fullPage: true });

    const pdfHref = await page.getByRole('link', { name: /Download signed PDF/ }).getAttribute('href');
    const cookies = await page.context().cookies();
    const res = await request.get(pdfHref!, { headers: { cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') } });
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('application/pdf');
    const body = await res.body();
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    if (SHOTS) (await import('node:fs')).writeFileSync(`${SHOTS}/report.pdf`, body);
  });

  test('PDF export requires a session', async ({ request }) => {
    const res = await request.get('/app/reports/00000000-0000-0000-0000-000000000000/pdf', { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(res.status());
  });

  test('Note structurer fills SOAP and flags risk cues', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/participants?q=Tom');
    await page.getByRole('link', { name: /Tom Nguyen/ }).click();
    await page.getByRole('link', { name: 'New note' }).click();
    await page.getByLabel('Session note').fill(
      'Tom said he felt less on edge this week. He prepared toast and a hot drink with two verbal prompts. He mentioned he fell in the bathroom on Sunday. Next session we will trial scrambled eggs.',
    );
    await page.getByRole('button', { name: 'Structure note' }).click();
    await expect(page.getByText('Structured offline')).toBeVisible();
    await expect(page.getByText('Possible risk in this note')).toBeVisible();
    await expect(page.getByLabel('Subjective')).toHaveValue(/less on edge/);
    await expect(page.getByLabel('Plan')).toHaveValue(/scrambled eggs/);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/structurer.png`, fullPage: true });
  });

  test('Caseload agent answers with tool receipts and record links', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/agent');
    await page.getByRole('button', { name: /Who is on track to run out of funding/ }).click();
    await expect(page.getByText(/On track to run out before plan end/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/tool call/)).toBeVisible();
    await expect(page.getByRole('link', { name: /↗ Tom Nguyen/ })).toBeVisible();
    await page.getByLabel('Message').fill('Show Maya’s Barthel trend');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText(/Maya Thompson, Barthel/)).toBeVisible({ timeout: 20_000 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/agent.png`, fullPage: true });
    await expect(page).toHaveURL(/thread=/);
  });
});
