import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { champions } from '../../src/content/index.ts';

const folder = new URL('../../assets/', import.meta.url);
const files = readdirSync(folder).filter((name) => name.endsWith('.glb'));

/** The description part of a GLB file. */
function describeModel(name: string) {
  const bytes = readFileSync(new URL(name, folder));
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as {
    meshes: { primitives: { indices: number }[] }[];
    accessors: { count: number }[];
    animations?: { name: string }[];
    skins?: { joints: number[] }[];
  };
}

describe('models', () => {
  it.each(files)('%s stays within its budget', (name) => {
    const { meshes, accessors, skins } = describeModel(name);
    const triangles = meshes
      .flatMap(({ primitives }) => primitives)
      .reduce((sum, { indices }) => sum + accessors[indices].count / 3, 0);
    const champion = champions.some(({ id }) => name === `${id}.glb`);
    const minion = /^(shieldhand|slinger)_/.test(name);
    expect(triangles).toBeLessThanOrEqual(champion ? 12_000 : minion ? 2_500 : 8_000);
    expect(statSync(new URL(name, folder)).size / 1024).toBeLessThan(champion ? 1_100 : 500);
    // The crowd shader has room for this many bones.
    if (skins) expect(skins[0].joints.length).toBeLessThanOrEqual(64);
  });
});

describe.each(champions)('$id', ({ id, abilities, passive }) => {
  it('has a portrait and a picture for every ability', () => {
    const names = [passive!.id, ...Object.values(abilities).map((ability) => ability!.id)];
    const wanted = [`portrait_${id}`, ...names.map((name) => `icon_${name.replace('.', '_')}`)];
    for (const name of wanted) expect(existsSync(new URL(`ui/${name}.webp`, folder)), name).toBe(true);
  });

  it('has a movement for everything it can do', () => {
    const clips = describeModel(`${id}.glb`).animations!.map(({ name }) => name);
    for (const name of ['idle', 'run', 'attack1', 'death', 'castQ', 'castW', 'castE', 'castR']) {
      expect(clips).toContain(name);
    }
  });
});
