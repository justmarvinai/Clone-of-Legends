import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // Without a graphics card one page keeps all cores of a small machine busy. Two at once would starve each other.
  timeout: 150_000,
  expect: { timeout: 20_000 },
  workers: process.env.CI ? 1 : 2,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 720 } },
  // Never reuses a server that is already there: it could serve an older build.
  webServer: { command: 'pnpm preview', port: 4173, reuseExistingServer: false },
});
