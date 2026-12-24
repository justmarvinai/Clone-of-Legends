import { execSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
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

/** Hosts do not compress models on the way, so they are packed here. That saves a quarter of the download. */
const packModels: Plugin = {
  name: 'pack-models',
  apply: 'build',
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type === 'asset' && file.fileName.endsWith('.glb'))
        file.source = gzipSync(file.source, { level: 9 });
    }
  },
};

/** What the real host sends with every page. Without it a test can be green while the live game is locked out. */
const { headers } = host.headers.find(({ source }) => source === '/(.*)')!;

export default defineConfig({
  plugins: [react(), packModels],
  define: { __BUILD__: JSON.stringify(commit()) },
  worker: { format: 'es' },
  preview: { headers: Object.fromEntries(headers.map(({ key, value }) => [key, value])) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  // Tests that play through many fights need a while on slow machines.
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
