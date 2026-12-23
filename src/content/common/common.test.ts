import { describe, expect, it } from 'vitest';
import { addEffect } from '../../sim/core/effects.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { canSee } from '../../sim/systems/vision.ts';
import { ofType, run } from '../../sim/testkit.ts';
import { rules } from '../match/rules.ts';
import { act, place, startMatch, strike } from '../testkit.ts';

const DUEL = [
  ['juno', 0, 'mid'],
  ['juno', 1, 'mid'],
] as const;

const withTalisman = (id: string) => ({ talismans: [id, 'brand'], oaths: ['long_blade'] });

describe('return to the Hearth', () => {
  it('takes seven seconds of standing still', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno] = heroes;
    place(world, juno, -20, 0);
    act(world, juno, { type: 'cast', slot: 'B', x: 0, y: 0 }, 6.9);
    expect(juno.x).toBeCloseTo(-20);
    run(world, 0.2);
    expect(Math.hypot(juno.x - world.map.match!.hearths[0].x, juno.y)).toBeLessThan(rules.hearth.radius);
  });

  it('is broken off by a step and by a blow', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno, foe] = heroes;
    place(world, juno, -20, 0);
    act(world, juno, { type: 'cast', slot: 'B', x: 0, y: 0 }, 3);
    act(world, juno, { type: 'move', x: -18, y: 0 }, 5);
    expect(juno.x).toBeCloseTo(-18, 0);
    act(world, juno, { type: 'cast', slot: 'B', x: 0, y: 0 }, 3);
    strike(world, foe, juno, 5);
    run(world, 6);
    expect(juno.x).toBeCloseTo(-18, 0);
  });

  it('is faster while the Eclipse lasts', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno] = heroes;
    world.match!.teams[0].eclipseUntil = 60;
    place(world, juno, -20, 0);
    act(world, juno, { type: 'cast', slot: 'B', x: 0, y: 0 }, 4.1);
    expect(juno.x).toBeLessThan(-100);
  });
});

describe('Lanterns', () => {
  it('see for the team, hide after a moment and are limited', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno, foe] = heroes;
    place(world, juno, 0, 0);
    place(world, foe, 9, 0);
    act(world, juno, { type: 'cast', slot: 'L', x: 4, y: 0 }, 0.2);
    const lantern = world.units.find(({ def }) => def.id === 'lantern.dawn')!;
    expect(juno.hero!.lanterns.charges).toBe(rules.lantern.charges - 1);
    run(world, 3);
    expect(canSee(world, 1, lantern)).toBe(false);
    expect(canSee(world, 0, lantern)).toBe(true);
    // The owner leaves, the light stays.
    place(world, juno, -120, 0);
    run(world, 0.3);
    expect(canSee(world, 0, foe)).toBe(true);
    juno.hero!.lanterns.charges = 9;
    place(world, juno, 0, 0);
    for (let i = 0; i < 5; i++) act(world, juno, { type: 'cast', slot: 'L', x: 3, y: i - 2 }, 0.7);
    const standing = world.units.filter(({ def, alive }) => alive && def.id === 'lantern.dawn');
    expect(standing).toHaveLength(rules.lantern.limit);
  });

  it('are found with a Snuffer and broken with three attacks', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno, foe] = heroes;
    place(world, juno, 0, 0);
    act(world, juno, { type: 'cast', slot: 'L', x: 4, y: 0 }, 0.2);
    const lantern = world.units.find(({ def }) => def.id === 'lantern.dawn')!;
    place(world, juno, -120, 0);
    place(world, foe, 9, 0);
    act(world, foe, { type: 'buy', item: 'snuffer' });
    place(world, foe, world.map.match!.hearths[1].x, 0);
    act(world, foe, { type: 'buy', item: 'snuffer' });
    place(world, foe, 9, 0);
    run(world, 2);
    const gold = foe.hero!.gold;
    act(world, foe, { type: 'cast', slot: '1', x: 5, y: 1 }, 0.4);
    expect(canSee(world, 1, lantern)).toBe(true);
    act(world, foe, { type: 'attack', target: lantern.id }, 6);
    expect(lantern.alive).toBe(false);
    expect(foe.hero!.lanternsBroken).toBe(1);
    expect(foe.hero!.gold).toBe(gold + rules.lantern.gold);
  });
});

describe('brush', () => {
  it('hides from those outside, not from those inside', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno, foe] = heroes;
    const { grid } = world;
    const spot = { x: 0, y: 0 };
    search: for (let x = -70; x < 0; x++) {
      for (let y = -65; y < 65; y++) {
        if (!grid.brushAt(x, y) || !grid.walkable(x, y, 1)) continue;
        for (const [dx, dy] of [
          [6, 0],
          [0, 6],
          [0, -6],
        ]) {
          if (grid.brushAt(x + dx, y + dy) || !grid.lineClear(x, y, x + dx, y + dy, 0.75)) continue;
          spot.x = x;
          spot.y = y;
          place(world, foe, x + dx, y + dy);
          break search;
        }
      }
    }
    place(world, juno, spot.x, spot.y);
    run(world, 0.3);
    expect(juno.brush).toBeGreaterThan(0);
    expect(canSee(world, 1, juno)).toBe(false);
    expect(canSee(world, 0, foe)).toBe(true);
    place(world, foe, spot.x, spot.y);
    run(world, 0.3);
    expect(canSee(world, 1, juno)).toBe(true);
  });
});

describe('Talismans', () => {
  it('Blink moves at once', () => {
    const { world, heroes } = startMatch(DUEL, withTalisman('blink'));
    const [juno] = heroes;
    place(world, juno, 0, 0);
    act(world, juno, { type: 'cast', slot: 'D', x: 20, y: 0 }, 0.05);
    expect(juno.x).toBeCloseTo(4.8, 0);
  });

  it('Unbind works while stunned and frees the champion', () => {
    const { world, heroes } = startMatch(DUEL, withTalisman('unbind'));
    const [juno, foe] = heroes;
    applyStatus(world, juno, 'stun', 3, foe);
    expect(juno.statuses).toHaveLength(1);
    act(world, juno, { type: 'cast', slot: 'D', x: 0, y: 0 }, 0.1);
    expect(juno.statuses).toHaveLength(0);
  });

  it('Stoneskin shields, Shared Breath heals two', () => {
    const stone = startMatch(DUEL, withTalisman('stoneskin'));
    act(stone.world, stone.heroes[0], { type: 'cast', slot: 'D', x: 0, y: 0 }, 0.1);
    expect(stone.heroes[0].shields.length).toBe(1);
    const { world, heroes } = startMatch(
      [
        ['juno', 0, 'low'],
        ['brannoch', 0, 'support'],
      ],
      withTalisman('shared_breath'),
    );
    heroes.forEach((unit, i) => {
      place(world, unit, i * 3, 0);
      unit.health = 100;
    });
    act(world, heroes[0], { type: 'cast', slot: 'D', x: 0, y: 0 }, 0.1);
    for (const unit of heroes) expect(unit.health).toBeGreaterThan(170);
  });

  it('Cinder Trail burns whoever follows', () => {
    const { world, heroes } = startMatch(DUEL, withTalisman('cinder_trail'));
    const [juno, foe] = heroes;
    place(world, juno, 0, 0);
    place(world, foe, -1, 0);
    act(world, juno, { type: 'cast', slot: 'D', x: 0, y: 0 });
    act(world, juno, { type: 'move', x: 12, y: 0 }, 2);
    expect(foe.health).toBeLessThan(foe.stats.health - 20);
  });

  it('Slipstream speeds up friends in the lane of wind', () => {
    const { world, heroes } = startMatch(DUEL, withTalisman('slipstream'));
    const [juno, foe] = heroes;
    place(world, juno, 0, 0);
    place(world, foe, 5, 0);
    run(world, 0.1);
    const [own, other] = [juno.stats.moveSpeed, foe.stats.moveSpeed];
    act(world, juno, { type: 'cast', slot: 'D', x: 10, y: 0 }, 0.3);
    expect(juno.stats.moveSpeed).toBeGreaterThan(own * 1.2);
    expect(foe.stats.moveSpeed).toBe(other);
  });

  it('Waygate leads to the tower closest to the cursor', () => {
    const { world, heroes } = startMatch(DUEL, withTalisman('waygate'));
    const [juno] = heroes;
    place(world, juno, -90, 0);
    const outer = world.match!.structures.find(
      ({ team, spawn }) => team === 0 && spawn.lane === 2 && spawn.tier === 0,
    )!;
    act(world, juno, { type: 'cast', slot: 'D', x: outer.x + 3, y: outer.y }, 2.7);
    expect(Math.hypot(juno.x - outer.x, juno.y - outer.y)).toBeLessThan(6);
  });

  it('Brand only bites monsters and minions', () => {
    const { world, heroes } = startMatch(DUEL);
    const [juno, foe] = heroes;
    juno.abilities.find(({ slot }) => slot === 'F')!.def = world.content.talismans.find(
      ({ id }) => id === 'talisman.brand',
    )!;
    place(world, juno, 0, 0);
    place(world, foe, 3, 0);
    const events = act(world, juno, { type: 'cast', slot: 'F', x: 3, y: 0, target: foe.id }, 0.1);
    expect(ofType(events, 'castRejected')[0]?.reason).toBe('target');
    const minion = world.spawn({ def: 'shieldhand.dusk', team: 1, x: 2, y: 2 });
    run(world, 0.1);
    act(world, juno, { type: 'cast', slot: 'F', x: 2, y: 2, target: minion.id }, 0.1);
    expect(minion.health).toBeLessThanOrEqual(Math.max(0, minion.stats.health - 440));
  });
});

it('buffs of the big camps pass on to nobody and end on their own', () => {
  const { world, heroes } = startMatch(DUEL);
  const [juno] = heroes;
  addEffect(world, juno, world.effect('buff.wildfire'), { duration: 2 });
  run(world, 1.9);
  expect(juno.effects.some(({ def }) => def.id === 'buff.wildfire')).toBe(true);
  run(world, 0.2);
  expect(juno.effects.some(({ def }) => def.id === 'buff.wildfire')).toBe(false);
});
