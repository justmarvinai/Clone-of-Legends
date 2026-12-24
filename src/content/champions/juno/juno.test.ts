import { describe, expect, it } from 'vitest';
import type { Slot } from '../../../sim/core/constants.ts';
import type { MapSpawn } from '../../../sim/core/mapdef.ts';
import { World } from '../../../sim/core/world.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { canSee } from '../../../sim/systems/vision.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { content } from '../../index.ts';

function scene(enemies: [string, number, number][], level = 6) {
  const spawns: MapSpawn[] = [
    { def: 'juno', team: 0, x: -20, y: 0 },
    ...enemies.map(([def, x, y]) => ({ def, team: 1, x, y }) as MapSpawn),
  ];
  const world = new World(content, { seed: 3, map: 'yard', empty: true, spawns });
  const [juno, ...others] = world.units;
  world.setLevel(juno, level);
  juno.health = juno.stats.health;
  juno.mana = juno.stats.mana;
  const cast = (slot: Slot, x: number, y: number) => world.issue(juno.id, { type: 'cast', slot, x, y });
  return { world, juno, others, cast };
}

describe('Juno Marrable', () => {
  it('Vigil: standing still extends the range, walking resets it', () => {
    const { world, juno } = scene([]);
    run(world, 1.6);
    expect(juno.stats.range).toBeCloseTo(7.6 + 2.6);
    world.issue(juno.id, { type: 'move', x: -15, y: 0 });
    run(world, 0.1);
    expect(juno.stats.range).toBeCloseTo(7.6, 1);
  });

  it('Vigil Apex: grants Pierce at level 16', () => {
    const { world, juno } = scene([], 16);
    run(world, 1.6);
    expect(juno.stats.pierce).toBe(18);
  });

  it('Ricochet: jumps to an enemy behind, weaker when the first survives', () => {
    const { world, others, cast } = scene([
      ['straw.post', -14, 0],
      ['straw.post', -10, 1],
      ['straw.post', -14, 6],
    ]);
    cast('Q', -10, 0);
    const hits = ofType(run(world, 1), 'damage');
    expect(hits.map((hit) => hit.target)).toEqual([others[0].id, others[1].id]);
    expect(hits[1].amount / hits[0].amount).toBeCloseTo(0.7);
  });

  it('Ricochet: jumps harder when the first one dies', () => {
    const { world, others, cast } = scene([
      ['straw.pip', -14, 0],
      ['straw.post', -10, 0],
    ]);
    others[0].health = 1;
    cast('Q', -10, 0);
    const hits = ofType(run(world, 1), 'damage');
    const armor = 100 / 130;
    expect(hits[1].amount / (hits[0].amount * armor)).toBeCloseTo(1.4);
  });

  it('Censer: hides her from outside, not from enemies inside', () => {
    const { world, juno, others, cast } = scene([['straw.pip', -10, 0]]);
    cast('W', -20, 0);
    run(world, 0.5);
    expect(canSee(world, 1, juno)).toBe(false);
    others[0].x = -18;
    expect(canSee(world, 1, juno)).toBe(true);
    run(world, 6);
    expect(world.zones).toHaveLength(0);
  });

  it('Recoil: throws her backward on the next tick, damages and slows', () => {
    const { world, juno, others, cast } = scene([['straw.post', -16, 0]]);
    cast('E', -10, 0);
    world.step();
    world.step();
    expect(juno.x).toBeLessThan(-20);
    run(world, 0.4);
    expect(juno.x).toBeCloseTo(-25.2);
    expect(others[0].health).toBeLessThan(3000);
    expect(others[0].statuses[0].kind).toBe('slow');
  });

  it('Recoil: crosses the thin fence behind her', () => {
    const { world, juno, cast } = scene([]);
    juno.x = -28;
    juno.y = 4;
    cast('E', 0, 4);
    run(world, 0.5);
    expect(juno.x).toBeLessThan(-31);
  });

  it('Canonize: grows with every unit it passes through', () => {
    const { world, cast } = scene([
      ['straw.post', -10, 0],
      ['straw.post', 0, 0],
      ['straw.post', 10, 0],
    ]);
    cast('R', 0, 0);
    const hits = ofType(run(world, 1.6), 'damage');
    expect(hits).toHaveLength(3);
    expect(hits[1].amount / hits[0].amount).toBeCloseTo(1.12);
    expect(hits[2].amount / hits[0].amount).toBeCloseTo(1.24);
  });

  it('Canonize: a stun interrupts it and costs part of the cooldown', () => {
    const { world, juno, others, cast } = scene([['straw.post', -10, 0]]);
    cast('R', 0, 0);
    run(world, 0.5);
    applyStatus(world, juno, 'stun', 1, others[0]);
    expect(ofType(run(world, 1.5), 'damage')).toHaveLength(0);
    const cooldown = juno.abilities.find(({ slot }) => slot === 'R')!.duration;
    expect(cooldown).toBeCloseTo(30);
  });

  it('never drops input: a move during a cast and a cast during a cast both happen', () => {
    const { world, juno, cast } = scene([['straw.post', -10, 0]]);
    cast('Q', 0, 0);
    run(world, 0.05);
    world.issue(juno.id, { type: 'move', x: -20, y: -6 });
    cast('W', -20, 0);
    const events = run(world, 1.2);
    expect(ofType(events, 'castRelease').map(({ slot }) => slot)).toEqual(['Q', 'W']);
    expect(juno.y).toBeLessThan(-1);
  });
});
