import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { champions } from '../../src/content/index.ts';
import { itemShots, oathShots } from './viewer/itemShots.ts';
import { talismanShots } from './viewer/talismanShots.ts';

const folder = new URL('../../assets/', import.meta.url);
const files = readdirSync(folder).filter((name) => name.endsWith('.glb'));

/** The description part of a GLB file. */
function describeModel(name: string) {
  const bytes = readFileSync(new URL(name, folder));
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as {
    meshes: { primitives: { indices: number; extras?: { outline?: { start: number; count: number } } }[] }[];
    accessors: { count: number }[];
    animations?: { name: string; extras?: { hit?: number; stride?: number } }[];
    skins?: { joints: number[] }[];
  };
}

/** Most triangles and kilobytes for each kind of model. The first rule that fits counts. */
const budgets: [rule: RegExp, triangles: number, size: number][] = [
  [/^(shieldhand|slinger|ram|zealot)_/, 2_500, 250],
  [/^(shardling|lamp_moth)\./, 1_800, 150],
  [/^rimecrawler\./, 3_000, 300],
  [/^(thornmane|stillhorn|mosshorn)\./, 5_000, 350],
  [/^(siegeback|colossus)\./, 8_000, 550],
  [/^eclipse\./, 9_000, 650],
  [/^ruin_/, 3_500, 200],
  [/^beacon_/, 5_000, 250],
  [/^daywell_/, 8_000, 370],
  [/^(rampart|bastion)_/, 2_500, 150],
  [/^hearth_/, 4_000, 200],
  [/^stall_/, 6_000, 250],
  [/^windmill\./, 5_000, 250],
  [/^watchpost\./, 3_000, 150],
  [/^(lantern_|snuffer)/, 900, 60],
  [/^disc_/, 1_500, 60],
  [/^(windmill_sails|dead_tree|kettle|umbrella|screen|door)\./, 1_500, 120],
  [/./, 8_000, 500],
];
const creatures = [
  ...[
    'thornmane',
    'stillhorn',
    'mosshorn',
    'rimecrawler',
    'siegeback',
    'shardling',
    'lamp_moth',
    'colossus',
    'eclipse',
  ],
  ...['shieldhand', 'slinger', 'ram', 'zealot'].flatMap((name) => [`${name}_dawn`, `${name}_dusk`]),
];
/** Abilities that change how a champion stands and walks instead of having a movement of their own. */
const REPLACED: Record<string, Record<string, string>> = { kessrith: { castW: 'snuffed' } };
/** Movements beyond standing, walking, striking and falling. */
const extras: Record<string, string[]> = {
  thornmane: ['castQ', 'rest'],
  stillhorn: ['castQ', 'rest'],
  mosshorn: ['castQ', 'rest'],
  rimecrawler: ['rest'],
  siegeback: ['castQ', 'rest'],
  colossus: ['castQ', 'castW'],
  eclipse: ['castQ', 'castW'],
};

describe('models', () => {
  it.each(files)('%s stays within its budget', (name) => {
    const { meshes, accessors, skins } = describeModel(name);
    const triangles = meshes
      .flatMap(({ primitives }) => primitives)
      .reduce(
        (sum, { indices, extras }) => sum + (extras?.outline?.start ?? accessors[indices].count) / 3,
        0,
      );
    const champion = champions.some(({ id }) => name === `${id}.glb`);
    const [, most, size] = champion ? [/./, 12_000, 1_100] : budgets.find(([rule]) => rule.test(name))!;
    expect(triangles).toBeLessThanOrEqual(most);
    expect(statSync(new URL(name, folder)).size / 1024).toBeLessThan(size);
    // Shadows are drawn with a simple shape. Without it a big fight costs a fifth more triangles.
    const [{ extras }] = meshes[0].primitives;
    if (triangles >= 300) expect(extras?.outline?.count).toBeLessThan(triangles * 1.6);
    // The crowd shader has room for this many bones.
    if (skins) expect(skins[0].joints.length).toBeLessThanOrEqual(64);
  });
});

describe('creatures', () => {
  it.each(creatures)('%s can do everything the game asks for', (name) => {
    const { animations } = describeModel(`${name}.glb`);
    const clips = new Map(animations!.map((clip) => [clip.name, clip.extras]));
    for (const clip of ['idle', 'run', 'attack', 'death', ...(extras[name] ?? [])]) {
      expect([...clips.keys()]).toContain(clip);
      // Strikes need the moment in which they land.
      if (/^(attack|cast)/.test(clip)) expect(clips.get(clip)?.hit, clip).toBeGreaterThan(0);
    }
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
    for (const name of [
      'idle',
      'run',
      'attack1',
      'death',
      'castQ',
      'castW',
      'castE',
      'castR',
      'recall',
      'taunt',
    ]) {
      expect(clips).toContain(REPLACED[id]?.[name] ?? name);
    }
  });
});

describe('pictures', () => {
  it('of items, oaths and talismans are all made and small', () => {
    for (const name of Object.keys({ ...itemShots, ...oathShots, ...talismanShots })) {
      const file = new URL(`ui/${name}.webp`, folder);
      expect(existsSync(file), name).toBe(true);
      expect(statSync(file).size / 1024, name).toBeLessThan(6);
    }
  });
});
