import { beforeAll, describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { TICK_RATE } from '../sim/core/constants.ts';
import { World } from '../sim/core/world.ts';
import { Director } from './director.ts';
import { fillTeam } from './lineup.ts';

const setUp = (seed: number) => {
  const world = new World(content, { seed, map: 'meridian' });
  fillTeam(world, 0);
  fillTeam(world, 1);
  return { world, director: new Director(world, seed) };
};

function play(world: World, director: Director, until: number, each: () => void = () => {}): void {
  while (world.time < until) {
    world.events.length = 0;
    director.update(world);
    world.step();
    each();
  }
}

describe('bots in the first five minutes', () => {
  const { world, director } = setUp(3);
  const longest = new Map<number, number>();
  const still = new Map<number, number>();
  let away = 0;

  beforeAll(() => {
    play(world, director, 300, () => {
      if (world.time < 60) return;
      for (const { unit, doing } of director.bots) {
        const busy = unit.moving || unit.attackHitsAt > 0 || unit.cast || !unit.alive || doing === 'rest';
        const ticks = busy || world.time - unit.lastFoughtAt < 2 ? 0 : (still.get(unit.id) ?? 0) + 1;
        still.set(unit.id, ticks);
        longest.set(unit.id, Math.max(longest.get(unit.id) ?? 0, ticks));
        if (!world.grid.walkable(unit.x, unit.y, unit.def.radius * 0.7) && !unit.motion) away++;
      }
    });
  }, 30_000);

  it('learn, buy and earn', () => {
    for (const { unit, hero } of director.bots) {
      expect(unit.level, hero.role).toBeGreaterThanOrEqual(3);
      expect(hero.points, hero.role).toBeLessThanOrEqual(1);
      expect(hero.items.filter(Boolean).length, hero.role).toBeGreaterThanOrEqual(1);
      expect(hero.earned, hero.role).toBeGreaterThan(700);
    }
  });

  it('take last hits in the lanes and camps in the wild', () => {
    let hits = 0;
    for (const { hero, lane } of director.bots) {
      if (lane < 0) expect(hero.camps).toBeGreaterThanOrEqual(3);
      else hits += hero.lastHits;
    }
    // Twenty matches had between 42 and 114, 66 on average.
    expect(hits).toBeGreaterThan(35);
  });

  it('never stand around for long and never end up in the rock', () => {
    for (const { unit, hero } of director.bots) {
      expect((longest.get(unit.id) ?? 0) / TICK_RATE, hero.role).toBeLessThan(18);
    }
    expect(away).toBe(0);
  });

  it('know only what their team sees', () => {
    for (const { senses } of director.teams) {
      for (const foe of senses.enemies) expect(foe.team).not.toBe(senses.team);
    }
  });
});

describe('a bot at home', () => {
  it('goes back to its lane when the gold does not buy anything', () => {
    const { world, director } = setUp(5);
    play(world, director, 30);
    const bot = director.bots.find(({ hero }) => hero.role === 'low')!;
    const home = world.map.match!.hearths[bot.unit.team as 0 | 1];
    Object.assign(bot.unit, { x: home.x, y: home.y });
    // A full bag of parts that lead nowhere cheap: nothing can be bought, however rich the bot feels.
    const parts = ['splinterstring', 'splinterstring', 'splinterstring', 'splinterstring', 'fletchers_boots'];
    const defs = parts.map((id) => content.items.find((item) => item.id === id)!);
    expect(defs.every(Boolean)).toBe(true);
    bot.hero.items.forEach((_, i) => {
      bot.hero.items[i] = { def: defs[i % defs.length], count: 1, paid: 0 };
    });
    bot.hero.gold = 1500;
    play(world, director, 50);
    expect(Math.hypot(bot.unit.x - home.x, bot.unit.y - home.y)).toBeGreaterThan(30);
  });
});

it('plays the same match again from the same seed', () => {
  const trace = () => {
    const { world, director } = setUp(9);
    play(world, director, 45);
    return world.units.map(({ id, x, y, health }) => [id, x, y, health]);
  };
  expect(trace()).toEqual(trace());
}, 20_000);
