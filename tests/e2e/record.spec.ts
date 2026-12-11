import { expect, test } from '@playwright/test';
import { signIn, signUp } from './helpers';

const SHOTS = process.env.E2E_SHOTS_DIR;
const shot = async (page: import('@playwright/test').Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

test.describe('clinical record', () => {
  test('create participant → consent → plan → goal → note → sign → amend', async ({ page }) => {
    await signUp(page, { discipline: 'occupational_therapy', name: 'Casey Fields' });

    // Participant
    await page.goto('/app/participants/new');
    await page.getByRole('button', { name: 'Create participant' }).click();
    await expect(page.getByText('Enter a first name.')).toBeVisible();
    await page.getByLabel('First name').fill('Robin');
    await page.getByLabel('Last name').fill('Avery');
    await page.getByLabel('NDIS number').fill('430 555 123');
    await page.getByLabel('Date of birth').fill('1990-05-04');
    await page.getByLabel('Primary disability').fill('Acquired brain injury');
    await page.getByRole('button', { name: 'Create participant' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Robin Avery');
    await expect(page.getByText('Participant created')).toBeVisible();
    await expect(page.getByText('No AI consent · offline drafting only')).toBeVisible();
    const participantUrl = page.url().split('?')[0]!;

    // Consent
    await page.getByRole('navigation', { name: 'Participant sections' }).getByRole('link', { name: /Safety & consent/ }).click();
    await page.getByText('Record a consent').click();
    await page.getByRole('button', { name: 'Record consent' }).click();
    await expect(page.getByText('AI-assisted drafting consent recorded.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('AI consent current')).toBeVisible();

    // Plan
    await page.getByRole('navigation', { name: 'Participant sections' }).getByRole('link', { name: 'Funding' }).click();
    await page.getByLabel('Plan end').fill('2027-11-30');
    await page.getByLabel('Capacity Building: Improved Daily Living').fill('12,000');
    await page.getByRole('button', { name: 'Save plan' }).click();
    await expect(page.getByText('Plan saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('$12,000').first()).toBeVisible();

    // Goal with GAS
    const tabs = page.getByRole('navigation', { name: 'Participant sections' });
    await tabs.getByRole('link', { name: /^Goals/ }).click();
    await page.getByLabel('Goal (clinical wording)').fill('Prepares a simple hot meal independently');
    await page.getByLabel('Domain').selectOption('daily_living');
    for (const [lvl, text] of [
      ['-2', '5+ prompts'],
      ['-1', '3–4 prompts'],
      ['0', '2 prompts'],
      ['1', '1 prompt'],
      ['2', 'Independent'],
    ] as const) {
      await page.getByLabel(new RegExp(`\\(${lvl}\\)$`)).fill(text);
    }
    await page.getByRole('button', { name: 'Add goal' }).click();
    await expect(page.getByText('Goal added with its attainment scale.')).toBeVisible();
    await page.reload();
    await page.locator('label').filter({ hasText: /^\+1$/ }).first().click();
    await page.getByRole('button', { name: 'Record attainment' }).click();
    await expect(page.getByText('Attainment recorded.')).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^63\.7|^60\.0|^5\d\.\d|^6\d\.\d/).first()).toBeVisible();
    await shot(page, 'goals');

    // Note: blocking language prevents signing; clean note signs and locks
    await page.goto(`${participantUrl}`);
    await page.getByRole('link', { name: 'New note' }).click();
    await expect(page.getByLabel('Participant', { exact: true })).toHaveValue(/[0-9a-f-]{36}/);
    await page.getByLabel('Session note').fill('Robin is wheelchair-bound and practised a kitchen task with two prompts.');
    await expect(page.getByText('1 blocking')).toBeVisible();
    await page.getByText(/I confirm this note is an accurate record/).click();
    await expect(page.getByRole('button', { name: 'Sign and lock' })).toBeDisabled();
    await page.getByLabel('Session note').fill('Robin uses a wheelchair and prepared toast and tea with two verbal prompts, down from five.');
    await page.getByText('Prepares a simple hot meal independently').click();
    await expect(page.getByText('$193.99').first()).toBeVisible();
    await shot(page, 'composer');
    await page.getByRole('button', { name: 'Sign and lock' }).click();
    await expect(page.getByText('This note is now part of the permanent record.')).toBeVisible();
    await expect(page.getByText('Signed and locked')).toBeVisible();

    // Amendment
    await page.getByLabel('Reason for amendment').fill('Clarify prompt type');
    await page.getByLabel('Amendment', { exact: true }).fill('Both prompts were verbal; no gestural cues were used.');
    await page.getByRole('button', { name: 'Add amendment' }).click();
    await expect(page.getByText('Amendment added to the record.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Both prompts were verbal; no gestural cues were used.')).toBeVisible();
    await shot(page, 'signed-note');

    // Funding reflects the billed session
    await page.goto(`${participantUrl}/funding`);
    await expect(page.getByText(/\$194 · 1 sessions|\$194/).first()).toBeVisible();

    // Timeline shows the events
    await page.goto(participantUrl);
    await expect(page.getByText(/Session note signed/)).toBeVisible();
    await expect(page.getByText(/Goal attainment \+1/)).toBeVisible();
  });

  test('raising a reportable incident sets a Commission deadline', async ({ page }) => {
    await signUp(page);
    await page.goto('/app/participants/new');
    await page.getByLabel('First name').fill('Sky');
    await page.getByLabel('Last name').fill('Turner');
    await page.getByRole('button', { name: 'Create participant' }).click();
    await page.getByRole('navigation', { name: 'Participant sections' }).getByRole('link', { name: /Safety & consent/ }).click();
    await page.getByLabel('Type').selectOption('reportable_incident');
    await page.getByLabel('Severity').selectOption('high');
    await page.getByLabel('Summary').fill('Unexplained injury reported by support worker');
    await page.getByRole('button', { name: 'Raise risk' }).click();
    await expect(page.getByText(/NDIS Commission notification due within 24 hours/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/notify the NDIS Commission by/)).toBeVisible();
    await expect(page.getByText(/1 open risk/).first()).toBeVisible();
  });

  test('seeded demo caseload renders, and palette search finds a participant', async ({ page }) => {
    await signIn(page);
    await page.goto('/app/participants');
    await expect(page.getByText('Tom Nguyen')).toBeVisible();
    await expect(page.getByText('Harper Stone')).toHaveCount(0); // other organisation
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('combobox', { name: 'Search' }).fill('Aisha');
    await page.getByRole('option', { name: /Aisha Rahman/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aisha Rahman');
    await expect(page.getByText('Open safety risk')).toBeVisible();
    await shot(page, 'overview-aisha');
    const nav = page.getByRole('navigation', { name: 'Participant sections' });
    for (const tab of ['Goals', 'Session notes', 'Funding', 'Safety & consent']) {
      await nav.getByRole('link', { name: new RegExp(`^${tab}`) }).click();
      await expect(nav.getByRole('link', { name: new RegExp(`^${tab}`) })).toHaveAttribute('aria-current', 'page');
      await shot(page, `tab-${tab.replace(/\W+/g, '-').toLowerCase()}`);
    }
  });

  test('a participant from another organisation returns 404', async ({ page }) => {
    await signIn(page, 'north@praxis.local');
    await page.goto('/app/participants');
    const href = await page.getByRole('link', { name: /Harper Stone/ }).getAttribute('href');
    await signIn(page);
    const res = await page.goto(href!);
    expect(res?.status()).toBe(404);
  });
});
