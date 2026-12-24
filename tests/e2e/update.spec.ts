import { expect, type Page, test } from '@playwright/test';

const ready = (page: Page) => expect(page.getByTestId('hud')).toBeVisible({ timeout: 90_000 });

async function openLobby(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (localStorage.getItem('sunderlight.settings')) return;
    localStorage.setItem('sunderlight.settings', JSON.stringify({ state: { quality: 'low' }, version: 1 }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Nim' }).click();
}

const start = (page: Page) => page.getByRole('button', { name: 'Start the match' }).click();

test('a page from before an update loads itself again and starts the chosen match', async ({ page }) => {
  await openLobby(page);
  // A new version is live: its start page names other files, and the old ones are gone.
  let updated = true;
  page.on('framenavigated', () => {
    updated = false;
  });
  await page.route('**/assets/session-*.js', (route) =>
    updated ? route.fulfill({ status: 404 }) : route.continue(),
  );
  await page.route('**/', async (route) => {
    if (route.request().resourceType() !== 'fetch') return route.continue();
    const answer = await route.fetch();
    return route.fulfill({
      response: answer,
      body: (await answer.text()).replace(/index-[^."]+\.js/, 'index-new.js'),
    });
  });
  await start(page);
  await ready(page);
  expect(updated).toBe(false);
});

test('a hiccup of the connection does not end the start', async ({ page }) => {
  await openLobby(page);
  let failed = 0;
  await page.route('**/assets/nim-*.glb', (route) => (failed++ === 0 ? route.abort() : route.continue()));
  await start(page);
  await ready(page);
  expect(failed).toBe(2);
});

test('when loading fails for good, there is a way on and a way back', async ({ page }) => {
  await openLobby(page);
  let offline = true;
  await page.route('**/assets/nim-*.glb', (route) => (offline ? route.abort() : route.continue()));
  await start(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('failed.png') });
  await page.getByRole('button', { name: 'Back to the lobby' }).click();
  await expect(page.getByRole('heading', { name: 'Sunderlight' })).toBeVisible();
  await start(page);
  await expect(page.getByRole('alert')).toBeVisible();
  offline = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await ready(page);
});
