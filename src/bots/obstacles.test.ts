import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { createBarrier } from '../sim/systems/barriers.ts';
import { createZone } from '../sim/systems/zones.ts';
import { Director } from './director.ts';
import { isFencedOff, isScreened, pastScreen, thisSide } from './obstacles.ts';
import { profileOf } from './profiles/index.ts';
import type { Level } from './skill.ts';

/** Juno, played by a bot, and an enemy on open ground. */
function setUp(level: Level = 'veteran') {
  const world = new World(content, { seed: 1, map: 'meridian' });
  const unit = world.join('juno', 0, 'low', profileOf('juno').loadout('low'));
  const rival = world.join('okko', 1, 'low', profileOf('okko').loadout('low'));
  const director = new Director(world, 1, { levels: [level, level], humans: [rival.id] });
  place(unit, -5, 0);
  place(rival, 0, 0);
  return { world, rival, bot: director.bots[0] };
}

function place(unit: Unit, x: number, y: number): void {
  Object.assign(unit, { x, y });
}

const plate = (world: World, source: Unit) =>
  createBarrier(world, source, {
    ...{ visual: 'okko.bulkhead', x: -1.5, y: 0, dirX: -1, dirY: 0, width: 4.4, duration: 2.5, screen: true },
  });

const ring = (world: World, source: Unit, x: number, y: number) =>
  createZone(world, source, { visual: 'dunmarrow.ring', x, y, radius: 5.4, duration: 4, fence: true });

describe('a plate that stops shots', () => {
  it('is noticed after the time a person needs, and never by beginners', () => {
    for (const [level, notices] of [
      ['veteran', true],
      ['novice', false],
    ] as const) {
      const { world, bot, rival } = setUp(level);
      plate(world, rival);
      expect(isScreened(world, bot, rival.x, rival.y)).toBe(false);
      world.time += 1;
      expect(isScreened(world, bot, rival.x, rival.y)).toBe(notices);
    }
  });

  it('keeps a bot from throwing something at it, until it stands beside it', () => {
    const { world, bot, rival } = setUp();
    plate(world, rival);
    world.time += 1;
    expect(bot.cast(world, 'Q', rival.x, rival.y)).toBe(false);
    const spot = pastScreen(world, bot, rival.x, rival.y)!;
    place(bot.unit, spot.x, spot.y);
    expect(isScreened(world, bot, rival.x, rival.y)).toBe(false);
    expect(bot.cast(world, 'Q', rival.x, rival.y)).toBe(true);
  });

  it('does not bother whoever stands behind it or belongs to the same side', () => {
    const { world, bot, rival } = setUp();
    plate(world, bot.unit);
    world.time += 1;
    expect(isScreened(world, bot, rival.x, rival.y)).toBe(false);
  });
});

describe('a ring that throws everybody back', () => {
  it('keeps those inside who are inside', () => {
    const { world, bot, rival } = setUp();
    ring(world, rival, -5, 0);
    world.time += 1;
    expect(isFencedOff(world, bot, 5, 0)).toBe(true);
    const spot = thisSide(world, bot, 5, 0);
    expect(Math.hypot(spot.x + 5, spot.y)).toBeLessThan(5.4 - bot.unit.def.radius - 0.7);
    expect(spot.x).toBeGreaterThan(-5);
  });

  it('is passed on the outside by those who are outside', () => {
    const { world, bot, rival } = setUp();
    ring(world, rival, 4, 0.5);
    world.time += 1;
    const spot = thisSide(world, bot, 12, 0);
    expect(Math.hypot(spot.x - 4, spot.y - 0.5)).toBeGreaterThan(5.4 + bot.unit.def.radius + 0.7);
    // Ways that do not touch it stay as they are.
    expect(thisSide(world, bot, -9, 3)).toEqual({ x: -9, y: 3 });
  });
});
