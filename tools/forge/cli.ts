/**
 * Makes everything in assets/ from code.
 *
 *   pnpm forge juno gate      builds models
 *   pnpm forge juno --quick   half the detail, into tools/forge/out, for looking at a shape
 *   pnpm forge outlines       only adds the simple shapes for shadows to models that have none
 *   pnpm forge grounds        paints the grounds
 *   pnpm forge items [brew]   builds the props of the shop into tools/forge/out, all or those with this in their name
 *   pnpm forge pictures       renders portraits, icons and medals from the finished models. The item pictures
 *                             need `pnpm forge items` before
 *
 * Models and grounds need Python 3.13 with requirements.txt. FORGE_PYTHON names the interpreter.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { addOutlines } from './outline.ts';

const root = new URL('../../', import.meta.url);

function python(module: string, args: string[]): void {
  const local = new URL('.venv/bin/python', import.meta.url).pathname;
  const program = process.env.FORGE_PYTHON ?? (existsSync(local) ? local : 'python3');
  const cwd = new URL('.', import.meta.url).pathname;
  const { status, error } = spawnSync(program, ['-m', module, ...args], { cwd, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) process.exit(status ?? 1);
}

/** Opens the photo studio in a hidden browser and saves what it made. */
async function pictures(only: string[]): Promise<void> {
  const server = await createServer({
    root: root.pathname,
    server: { port: 0, strictPort: false },
    logLevel: 'error',
  });
  await server.listen();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error.message));
    const query = only.length > 0 ? `?only=${only.join(',')}` : '';
    await page.goto(`${server.resolvedUrls!.local[0]}tools/forge/viewer/pictures.html${query}`);
    await page.waitForFunction(() => document.title === 'done', null, { timeout: 120_000 });
    const results = await page.evaluate(
      () => (window as unknown as { results: Record<string, string> }).results,
    );
    const folder = new URL('assets/ui/', root);
    await mkdir(folder, { recursive: true });
    for (const [name, data] of Object.entries(results)) {
      const bytes = Buffer.from(data, 'base64');
      await writeFile(new URL(`${name}.webp`, folder), bytes);
      console.log(`${name}: ${(bytes.length / 1024).toFixed(1)} KB`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

const [what, ...rest] = process.argv.slice(2);
if (!what) {
  console.log(
    'Usage: pnpm forge <model names> [--quick] | grounds [names] | items [parts of names] | pictures [parts of names]',
  );
  process.exit(1);
}
if (what === 'pictures') await pictures(rest);
else if (what === 'grounds') python('forge.paint_ground', rest);
else {
  // The simple shapes for shadows are part of every build. `outlines` adds those that are missing.
  if (what !== 'outlines') python('forge.build', [what, ...rest]);
  await addOutlines(new URL('assets/', root));
}
