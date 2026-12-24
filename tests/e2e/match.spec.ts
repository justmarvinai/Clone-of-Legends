import { expect, type Page, test } from '@playwright/test';

/** Collects everything the browser complains about. Low quality, as the test machine has no graphics card. */
async function open(page: Page, address: string): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('sunderlight.settings')) return;
    localStorage.setItem('sunderlight.settings', JSON.stringify({ state: { quality: 'low' }, version: 1 }));
  });
  await page.goto(address);
  return problems;
}

const ready = (page: Page) => expect(page.getByTestId('hud')).toBeVisible({ timeout: 90_000 });

test('the lobby starts a match and remembers the choice', async ({ page }) => {
  const problems = await open(page, '/');
  await page.getByRole('button', { name: 'Vespera' }).click();
  await page.getByRole('button', { name: 'High Road' }).click();
  await page.getByRole('button', { name: 'Dusk' }).click();
  await expect(page.getByRole('button', { name: 'Adept' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Veteran' }).click();
  await page.getByRole('button', { name: 'Start the match' }).click();
  await ready(page);
  await expect(page.getByTestId('topbar')).toBeVisible();
  await expect(page.getByTestId('minimap')).toBeVisible();

  await page.keyboard.press('Escape');
  await page
    .getByRole('dialog', { name: 'Paused' })
    .getByRole('button', { name: /^Leave/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Sunderlight' })).toBeVisible();
  for (const name of ['Vespera', 'High Road', 'Dusk', 'Veteran']) {
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  expect(problems).toEqual([]);
});

test('learning, buying and taking it back', async ({ page }) => {
  const problems = await open(page, '/?match&champion=brannoch&role=high&seed=4');
  await ready(page);
  const q = page.locator('[data-slot=Q]');
  await expect(q).toHaveAttribute('data-state', 'locked');
  await page.keyboard.press('Shift+KeyQ');
  await expect(q).toHaveAttribute('data-state', 'ready');

  const gold = page.getByTestId('gold');
  await expect(gold).toHaveText('500');
  await page.keyboard.press('KeyP');
  const shop = page.getByTestId('shop');
  await shop.getByRole('button', { name: /Dented Shield/ }).dblclick();
  await expect(gold).toHaveText('50');
  await shop.getByRole('button', { name: /Glowroot/ }).click({ button: 'right' });
  await expect(gold).toHaveText('0');
  await shop.getByRole('button', { name: 'Undo' }).click();
  await expect(gold).toHaveText('50');

  // The key of the shop is a letter like any other while searching.
  await shop.getByRole('searchbox').fill('');
  await page.keyboard.type('splinter');
  await expect(shop.getByRole('button', { name: /Splinterstring/ })).toBeVisible();
  await expect(shop.getByRole('button', { name: /Glowroot/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(shop).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeHidden();
  expect(problems).toEqual([]);
});

test('the scoreboard is there while Tab is held', async ({ page }) => {
  const problems = await open(page, '/?match&seed=4');
  await ready(page);
  await page.keyboard.down('Tab');
  await expect(page.getByTestId('scoreboard')).toBeVisible();
  await page.keyboard.up('Tab');
  await expect(page.getByTestId('scoreboard')).toBeHidden();
  expect(problems).toEqual([]);
});
