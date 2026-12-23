import { describe, expect, it } from 'vitest';
import { randomCommand } from '../../tools/headless/monkey.ts';
import { content } from '../content/index.ts';
import { PLAYER_SPAWN } from '../content/map/yard.ts';
import { Rng } from './core/rng.ts';
import { World } from './core/world.ts';

function play(seed: number, inputSeed: number): { hash: number; world: World } {
  const world = new World(content, { seed, map: 'yard', spawns: [PLAYER_SPAWN] });
  const player = world.units.find((unit) => unit.def.kind === 'champion')!;
  world.setLevel(player, 11);
  const input = new Rng(inputSeed);
  for (let i = 0; i < 60 * 40; i++) {
    if (i % 9 === 0) world.issue(player.id, randomCommand(world, player, input));
    world.events.length = 0;
    world.step();
  }
  return { hash: world.hash(), world };
}

describe('determinism', () => {
  it('same seed and commands give the same state', () => {
    expect(play(7, 1).hash).toBe(play(7, 1).hash);
  });

  it('different commands give a different state', () => {
    expect(play(7, 1).hash).not.toBe(play(7, 2).hash);
  });
});
