import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = import.meta.dirname;
/** Which top-level folders each folder may import from. */
const allowed: Record<string, string[]> = {
  sim: ['sim'],
  content: ['content', 'sim'],
  bots: ['bots', 'content', 'sim'],
  worker: ['worker', 'bots', 'content', 'sim'],
  client: ['client', 'content', 'worker/protocol.ts', 'sim/core'],
};

const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) && name.includes('/'));

describe('architecture', () => {
  it('folders only import what docs/ARCHITECTURE.md allows', () => {
    const broken: string[] = [];
    for (const file of files) {
      const layer = file.split('/')[0];
      const source = readFileSync(join(root, file), 'utf8');
      for (const [, path] of source.matchAll(/from '([^']+)'/g)) {
        if (!path.startsWith('.')) {
          if (layer !== 'client') broken.push(`${file} imports ${path}`);
          continue;
        }
        const target = relative(root, resolve(root, dirname(file), path)).replaceAll('\\', '/');
        if (!allowed[layer]?.some((prefix) => target === prefix || target.startsWith(`${prefix}/`))) {
          broken.push(`${file} imports ${target}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it('the simulation has no hidden inputs', () => {
    const forbidden = /Math\.random|Date\.|new Date|performance\.|\bwindow\b|\bdocument\b|setTimeout/;
    const dirty = files
      .filter((file) => /^(sim|content)\//.test(file))
      .filter((file) => forbidden.test(readFileSync(join(root, file), 'utf8')));
    expect(dirty).toEqual([]);
  });
});
