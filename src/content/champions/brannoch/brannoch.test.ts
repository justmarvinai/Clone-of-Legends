import { describe, expect, it } from 'vitest';
import type { Slot } from '../../../sim/core/constants.ts';
import type { MapSpawn } from '../../../sim/core/mapdef.ts';
import { World } from '../../../sim/core/world.ts';
import { hasStatus } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { content } from '../../index.ts';

/** Open ground in the yard, away from every wall. */
const X = -22;
const Y = 6;

function scene(others: [string, 0 | 1, number, number][], level = 6) {
  const spawns: MapSpawn[] = [
    { def: 'brannoch', team: 0, x: X, y: Y },
    ...others.map(([def, team, x, y]) => ({ def, team, x: X + x, y: Y + y }) as MapSpawn),
  ];
  const world = new World(content, { seed: 3, map: 'yard', empty: true, spawns });
  const [brannoch, ...units] = world.units;
  world.setLevel(brannoch, level);
  brannoch.health = brannoch.stats.health;
  brannoch.mana = brannoch.stats.mana;
  const cast = (slot: Slot, x: number, y: number) =>
    world.issue(brannoch.id, { type: 'cast', slot, x: X + x, y: Y + y });
  return { world, brannoch, units, cast };
}

describe('Brannoch', () => {
  it('Barred Way: enemies walk around the gate, friends walk through', () => {
    const { world, units, cast } = scene([
      ['juno', 1, 8, 0],
      ['juno', 0, 8, -9],
    ]);
    cast('Q', 4, 0);
    run(world, 0.4);
    expect(world.barriers).toHaveLength(1);
    const [enemy, friend] = units;
    friend.y = Y;
    enemy.y = Y + 0.1;
    friend.x = X + 9.6;
    world.issue(enemy.id, { type: 'move', x: X, y: Y + 3 });
    world.issue(friend.id, { type: 'move', x: X + 1.5, y: Y - 2 });
    let widest = 0;
    for (let i = 0; i < 90; i++) {
      run(world, 1 / 60);
      const inside = Math.abs(enemy.x - (X + 4)) < 0.6;
      if (inside) widest = Math.max(widest, 2.8 - Math.abs(enemy.y - Y));
    }
    // Never inside the planks: they reach 2.8 to both sides.
    expect(widest).toBeLessThanOrEqual(0);
    expect(friend.x).toBeLessThan(X + 3.5);
    run(world, 2);
    expect(world.barriers).toHaveLength(0);
  });

  it('Barred Way: stops the push of an enemy', () => {
    const { world, brannoch, units, cast } = scene([['straw.brute', 1, 3, 0]]);
    cast('Q', 5, 0);
    run(world, 0.3);
    units[0].x = X + 3;
    units[0].y = Y;
    // Stands between him and his own gate, so the shoulder throws it against the planks.
    cast('E', 3, -0.4);
    const events = run(world, 0.8);
    expect(ofType(events, 'dash')[0].unit).toBe(brannoch.id);
    expect(ofType(events, 'damage').some((hit) => hit.visual === 'brannoch.charge')).toBe(true);
  });

  it('Stand Firm: less damage from the front, nothing changes from behind', () => {
    const { world, brannoch, units, cast } = scene([
      ['straw.brute', 1, 2.2, 0],
      ['straw.brute', 1, -30, 0],
    ]);
    const hits = () => ofType(run(world, 3), 'damage').filter((hit) => hit.target === brannoch.id);
    const plain = hits()[0].amount;
    cast('W', 5, 0);
    run(world, 0.05);
    expect(brannoch.stance).toBe(1);
    const braced = ofType(run(world, 2), 'damage').filter((hit) => hit.target === brannoch.id);
    expect(braced[0].amount).toBeCloseTo(plain * 0.6, 3);
    expect(brannoch.memory.stored).toBeGreaterThan(0);
    units[0].x = brannoch.x - 2.2;
    brannoch.abilities[1].readyAt = 0;
    run(world, 1);
    cast('W', 50, 0);
    const behind = ofType(run(world, 2.2), 'damage').filter((hit) => hit.target === brannoch.id);
    expect(behind[0].amount).toBeCloseTo(plain, 3);
  });

  it('Stand Firm: pressing again throws the stored blows back and frees him', () => {
    const { world, brannoch, units, cast } = scene([['straw.post', 1, 3, 0]]);
    cast('W', 5, 0);
    run(world, 0.1);
    brannoch.memory.stored = 100;
    cast('W', 5, 0);
    const events = run(world, 0.1);
    const hit = ofType(events, 'damage')[0];
    expect(hit.target).toBe(units[0].id);
    expect(hit.amount).toBeCloseTo((50 + 100) * (100 / 130), 3);
    expect(ofType(events, 'burst')[0].visual).toBe('brannoch.release');
    expect(brannoch.stance).toBe(0);
    expect(brannoch.mods.size).toBe(0);
    expect(hasStatus(brannoch, 'disarm')).toBe(false);
  });

  it('Stand Firm: runs out by itself', () => {
    const { world, brannoch, cast } = scene([]);
    const speed = brannoch.stats.moveSpeed;
    cast('W', 5, 0);
    run(world, 0.2);
    expect(brannoch.stats.moveSpeed).toBeCloseTo(speed * 0.65);
    run(world, 2.6);
    expect(brannoch.stats.moveSpeed).toBeCloseTo(speed);
    expect(brannoch.facingLocked).toBe(false);
  });

  it('Shoulder Through: shoves aside, stuns only at a wall', () => {
    const open = scene([['juno', 1, 3, 0.4]]);
    open.cast('E', 8, 0);
    const free = run(open.world, 1);
    expect(open.units[0].y).toBeGreaterThan(Y + 2);
    expect(ofType(free, 'status').filter(({ kind }) => kind === 'stun')).toHaveLength(0);

    const walled = scene([['juno', 1, 3, 0.4]]);
    // The practice corridor of the yard runs along y = 18.
    for (const unit of walled.world.units) unit.y += 10;
    walled.world.issue(walled.brannoch.id, { type: 'cast', slot: 'E', x: X + 8, y: Y + 10 });
    const stopped = run(walled.world, 1);
    expect(ofType(stopped, 'status').filter(({ kind }) => kind === 'stun')).toHaveLength(1);
  });

  it('Closing Time: carries enemies to the middle and stuns them there', () => {
    const { world, units, cast } = scene([
      ['juno', 1, 2, 0.5],
      ['juno', 1, 11, -0.5],
      ['juno', 1, 6, 9],
    ]);
    cast('R', 7, 0);
    const events = run(world, 1.6);
    const caught = ofType(events, 'damage').map((hit) => hit.target);
    expect(caught.sort()).toEqual([units[0].id, units[1].id].sort());
    expect(Math.abs(units[0].x - (X + 7))).toBeLessThan(1.6);
    expect(Math.abs(units[1].x - (X + 7))).toBeLessThan(1.6);
    expect(hasStatus(units[0], 'stun')).toBe(true);
    expect(units[2].y).toBeCloseTo(Y + 9);
  });

  it('Toll: the third ability that hits rings the bell, Apex slows', () => {
    const { world, brannoch, units, cast } = scene([['straw.post', 1, 2.4, 0]], 16);
    world.training.noCooldowns = true;
    const rings: number[] = [];
    for (let i = 0; i < 3; i++) {
      cast('Q', 3, 0);
      rings.push(ofType(run(world, 0.5), 'burst').filter(({ visual }) => visual === 'brannoch.toll').length);
    }
    expect(rings).toEqual([0, 0, 1]);
    expect(brannoch.memory.gauge).toBe(0);
    expect(hasStatus(units[0], 'slow')).toBe(true);
  });
});
