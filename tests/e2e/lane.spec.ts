import { expect, type Page, test } from '@playwright/test';

/** Collects everything the browser complains about. Low quality, as the test machine has no graphics card. */
async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('sunderlight.settings')) return;
    localStorage.setItem('sunderlight.settings', JSON.stringify({ state: { quality: 'low' }, version: 1 }));
  });
  await page.goto('/');
  return problems;
}

async function enterLane(page: Page, champion = 'Juno'): Promise<void> {
  await page.getByRole('button', { name: champion }).click();
  await page.getByRole('button', { name: 'Enter the lane' }).click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 40_000 });
}

const fact = (page: Page, name: string) =>
  page.getByTestId('training').locator('dl > div', { hasText: name }).locator('dd');

test('attacks, casts and shows what happened', async ({ page }) => {
  const problems = await open(page);
  await enterLane(page);
  // A straw post stands to the lower left of the starting point.
  await page.mouse.move(320, 690);
  await page.keyboard.press('KeyX');
  await expect(fact(page, 'Last hit')).not.toHaveText('–', { timeout: 15_000 });

  await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-slot=Q]')).toHaveAttribute('data-state', 'waiting', { timeout: 10_000 });
  await page.keyboard.press('F2');
  await expect(page.getByTestId('perf').locator('dl > div', { hasText: 'Input delay' })).toContainText('ms');
  expect(problems).toEqual([]);
});

test('walks where the player clicks, even right after a fast mouse move', async ({ page }) => {
  const problems = await open(page);
  await enterLane(page);
  const range = fact(page, 'Attack range');
  await expect(range).toHaveText('10.2', { timeout: 10_000 });
  await page.mouse.click(400, 420, { button: 'right' });
  // Walking ends the range bonus of standing still.
  await expect(range).toHaveText('7.6', { timeout: 10_000 });
  await page.keyboard.press('KeyS');
  await expect(range).toHaveText('10.2', { timeout: 10_000 });
  expect(problems).toEqual([]);
});

test('champion choice and training switches work', async ({ page }) => {
  const problems = await open(page);
  await enterLane(page, 'Brannoch');
  // Brannoch fights up close.
  await expect(fact(page, 'Attack range')).toHaveText('1.5', { timeout: 10_000 });
  const training = page.getByTestId('training');
  await training.getByRole('button', { name: '+' }).click();
  await expect(training.locator('b')).toHaveText('7', { timeout: 10_000 });
  await training.getByLabel('Opponent').uncheck();
  await training.getByLabel('Daylight').fill('1');
  expect(problems).toEqual([]);
});

test('settings apply at once and are remembered', async ({ page }) => {
  const problems = await open(page);
  await enterLane(page, 'Brannoch');
  await page.keyboard.press('Escape');
  const menu = page.getByRole('dialog', { name: 'Paused' });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Aim while held' }).click();
  await menu.getByRole('button', { name: 'Medium' }).click();
  await menu.getByRole('button', { name: 'Leave the lane' }).click();
  await expect(page.getByRole('heading', { name: 'Sunderlight' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Brannoch' })).toHaveAttribute('aria-pressed', 'true');
  await enterLane(page);
  await page.keyboard.press('Escape');
  for (const name of ['Aim while held', 'Medium']) {
    await expect(menu.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  expect(problems).toEqual([]);
});

test('the performance test starts and can be left', async ({ page }) => {
  const problems = await open(page);
  await page.getByRole('button', { name: 'Performance test' }).click();
  const panel = page.getByTestId('benchmark');
  await expect(panel).toContainText('Quality: High', { timeout: 40_000 });
  await panel.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('heading', { name: 'Sunderlight' })).toBeVisible();
  expect(problems).toEqual([]);
});
