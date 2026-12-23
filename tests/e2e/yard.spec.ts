import { expect, type Page, test } from '@playwright/test';

/** Opens the training yard and collects everything the browser complains about. */
async function enterYard(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter the training yard' }).click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 40_000 });
  return problems;
}

const fact = (page: Page, name: string) =>
  page.getByTestId('training').locator('dl > div', { hasText: name }).locator('dd');

test('attacks, casts and shows what happened', async ({ page }) => {
  const problems = await enterYard(page);
  // A straw post stands to the right of the starting point.
  await page.mouse.move(905, 250);
  await page.keyboard.press('KeyX');
  await expect(fact(page, 'Last hit')).not.toHaveText('–', { timeout: 15_000 });

  await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-slot=Q]')).toHaveAttribute('data-state', 'waiting', { timeout: 10_000 });
  await expect(page.getByTestId('perf').locator('dl > div', { hasText: 'Input delay' })).toContainText('ms');
  expect(problems).toEqual([]);
});

test('walks where the player clicks, even right after a fast mouse move', async ({ page }) => {
  const problems = await enterYard(page);
  const range = fact(page, 'Attack range');
  await expect(range).toHaveText('10.2', { timeout: 10_000 });
  await page.mouse.click(640, 600, { button: 'right' });
  // Walking ends the range bonus of standing still.
  await expect(range).toHaveText('7.6', { timeout: 10_000 });
  await page.keyboard.press('KeyS');
  await expect(range).toHaveText('10.2', { timeout: 10_000 });
  expect(problems).toEqual([]);
});

test('training switches, pause, settings and leaving work', async ({ page }) => {
  const problems = await enterYard(page);
  await page.getByRole('button', { name: '+' }).click();
  await expect(page.getByTestId('training').locator('b')).toHaveText('7', { timeout: 10_000 });

  await page.keyboard.press('Escape');
  const menu = page.getByRole('dialog', { name: 'Paused' });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Aim while held' }).click();
  await menu.getByRole('button', { name: 'Leave the yard' }).click();
  await expect(page.getByRole('heading', { name: 'Sunderlight' })).toBeVisible();

  await page.getByRole('button', { name: 'Enter the training yard' }).click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press('Escape');
  await expect(menu.getByRole('button', { name: 'Aim while held' })).toHaveAttribute('aria-pressed', 'true');
  expect(problems).toEqual([]);
});
