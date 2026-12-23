import { describe, expect, it } from 'vitest';
import type { MapSpawn } from '../../sim/core/mapdef.ts';
import { World } from '../../sim/core/world.ts';
import { content } from '../index.ts';

const field = (spawns: MapSpawn[]) =>
  new World(content, { seed: 1, map: 'yard', spawns: spawns.map((spawn) => ({ facing: 0, ...spawn })) });

describe('practice figures', () => {
  it.each(['tower.dawn', 'slinger.dawn'])('are ignored by %s', (id) => {
    const world = field([
      { def: id, team: 0, x: 0, y: 0 },
      { def: 'straw.post', team: 1, x: 3, y: 0 },
    ]);
    const [guard, post] = world.units;
    for (let i = 0; i < 240; i++) world.step();
    expect(guard.target).toBe(0);
    expect(post.health).toBe(post.stats.health);
  });

  it('do not protect the enemies next to them', () => {
    const world = field([
      { def: 'tower.dawn', team: 0, x: 0, y: 0 },
      { def: 'straw.post', team: 1, x: 3, y: 0 },
      { def: 'slinger.dusk', team: 1, x: 4, y: 1 },
    ]);
    const enemy = world.units[2];
    for (let i = 0; i < 240; i++) world.step();
    expect(enemy.health).toBeLessThan(enemy.stats.health);
  });
});
