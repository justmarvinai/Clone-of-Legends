import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import host from './vercel.json' with { type: 'json' };

function commit(): string {
  const fromHost = process.env.VERCEL_GIT_COMMIT_SHA;
  if (fromHost) return fromHost.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

/** What the real host sends with every page. Without it a test can be green while the live game is locked out. */
const { headers } = host.headers.find(({ source }) => source === '/(.*)')!;

export default defineConfig({
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(commit()) },
  worker: { format: 'es' },
  preview: { headers: Object.fromEntries(headers.map(({ key, value }) => [key, value])) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  // Tests that play through many fights need a while on slow machines.
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
