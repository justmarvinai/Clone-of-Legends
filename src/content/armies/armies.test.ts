import { describe, expect, it } from 'vitest';
import type { MapSpawn } from '../../sim/core/mapdef.ts';
import { World } from '../../sim/core/world.ts';
import { content } from '../index.ts';

const field = (spawns: MapSpawn[], seed = 1) =>
  new World(content, { seed, map: 'yard', spawns: spawns.map((spawn) => ({ facing: 0, ...spawn })) });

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

it('neither side of an even duel has the better cards', () => {
  let wins = 0;
  const duels = 40;
  for (let seed = 1; seed <= duels; seed++) {
    const world = field(
      [
        { def: 'shieldhand.dawn', team: 0, x: -0.8, y: 0 },
        { def: 'shieldhand.dusk', team: 1, x: 0.8, y: 0, facing: Math.PI },
      ],
      seed,
    );
    const [dawn, dusk] = world.units.filter(({ def }) => def.id.startsWith('shieldhand'));
    world.issue(dawn.id, { type: 'attack', target: dusk.id });
    world.issue(dusk.id, { type: 'attack', target: dawn.id });
    while (dawn.alive && dusk.alive && world.time < 90) world.step();
    if (dawn.alive) wins++;
  }
  expect(wins).toBeGreaterThan(duels * 0.25);
  expect(wins).toBeLessThan(duels * 0.75);
});
