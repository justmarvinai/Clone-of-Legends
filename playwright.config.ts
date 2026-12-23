import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 2,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 720 } },
  // Never reuses a server that is already there: it could serve an older build.
  webServer: { command: 'pnpm preview', port: 4173, reuseExistingServer: false },
});
