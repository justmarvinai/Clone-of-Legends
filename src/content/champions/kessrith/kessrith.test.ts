import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { hasStatus } from '../../../sim/systems/status.ts';
import { canSee } from '../../../sim/systems/vision.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, place, startMatch, strike, YARD_X } from '../../testkit.ts';

describe('Kessrith', () => {
  it('Guttering: wounded champions glow, and it runs faster toward them', () => {
    const { world, hero, units } = duel('kessrith', [['juno', 1, 9, 0]]);
    const [juno] = units;
    const speed = hero.stats.moveSpeed;
    run(world, 0.3);
    expect(readMark(juno.marks, 'glow')).toBe(0);
    juno.health = juno.stats.health * 0.3;
    hero.facing = 0;
    run(world, 0.3);
    expect(readMark(juno.marks, 'glow')).toBe(1);
    expect(hero.stats.moveSpeed).toBeCloseTo(speed * 1.18);
    juno.health = juno.stats.health;
    run(world, 0.6);
    expect(readMark(juno.marks, 'glow')).toBe(0);
    expect(hero.stats.moveSpeed).toBeCloseTo(speed);
  });

  it('Guttering: sees the wounded through fog', () => {
    const { world, heroes } = startMatch([
      ['kessrith', 0, 'wild'],
      ['juno', 1, 'low'],
    ]);
    const [kessrith, juno] = heroes;
    place(world, kessrith, 0, 0);
    place(world, juno, 14.8, 0);
    run(world, 0.5);
    expect(canSee(world, 0, juno)).toBe(false);
    juno.health = juno.stats.health * 0.2;
    run(world, 0.3);
    expect(canSee(world, 0, juno)).toBe(true);
  });

  it('Lunge: bites after the leap, and comes back sooner when the target glows', () => {
    const { world, hero, units } = duel('kessrith', [['juno', 1, 5, 0]]);
    const [juno] = units;
    const cast = () =>
      world.issue(hero.id, { type: 'cast', slot: 'Q', x: juno.x, y: juno.y, target: juno.id });
    cast();
    const events = run(world, 0.6);
    expect(ofType(events, 'damage')[0].visual).toBe('kessrith.lunge');
    expect(hero.x).toBeGreaterThan(YARD_X + 2.5);
    const usual = hero.abilities[0].readyAt - world.time;
    hero.abilities[0].readyAt = 0;
    juno.health = juno.stats.health * 0.35;
    juno.x = hero.x + 5;
    run(world, 0.3);
    juno.health = juno.stats.health * 0.35;
    cast();
    run(world, 0.6);
    expect(hero.abilities[0].readyAt - world.time).toBeLessThan(usual * 0.6);
  });

  it('Snuff: hides it, and the next bite silences', () => {
    const { world, hero, units, cast } = duel('kessrith', [['juno', 1, 3, 0]]);
    const [juno] = units;
    cast('W', 0, 0);
    run(world, 0.3);
    expect(hero.stealthUntil).toBeGreaterThan(world.time);
    expect(canSee(world, 1, hero)).toBe(false);
    world.issue(hero.id, { type: 'attack', target: juno.id });
    const events = run(world, 1.2);
    expect(canSee(world, 1, hero)).toBe(true);
    expect(ofType(events, 'status').some(({ kind, unit }) => kind === 'silence' && unit === juno.id)).toBe(
      true,
    );
    expect(hero.stance).toBe(0);
  });

  it('Snuff: lasts twice as long when nobody was looking', () => {
    const { world, heroes } = startMatch([
      ['kessrith', 0, 'wild'],
      ['juno', 1, 'low'],
    ]);
    const [kessrith, juno] = heroes;
    world.setLevel(kessrith, 3);
    place(world, kessrith, 0, 0);
    place(world, juno, 60, 0);
    run(world, 0.3);
    world.issue(kessrith.id, { type: 'cast', slot: 'W', x: 0, y: 0 });
    run(world, 0.05);
    expect(kessrith.stealthUntil - world.time).toBeCloseTo(3.2, 1);
  });

  it('Worry: holds and drags the target backward, three bites', () => {
    const { world, hero, units, cast } = duel('kessrith', [['juno', 1, 2.6, 0]]);
    const [juno] = units;
    cast('E', 3, 0);
    const events = run(world, 0.7);
    expect(hasStatus(juno, 'stun')).toBe(true);
    const rest = run(world, 0.5);
    const bites = ofType([...events, ...rest], 'damage').filter(({ visual }) => visual === 'kessrith.worry');
    expect(bites).toHaveLength(3);
    expect(juno.x).toBeCloseTo(YARD_X, 0);
    expect(hero.x).toBeLessThan(YARD_X - 2);
    expect(hero.stance).toBe(0);
    expect(hasStatus(juno, 'stun')).toBe(false);
  });

  it('Worry: lets go when somebody strikes it down', () => {
    const { world, hero, units, cast } = duel('kessrith', [['juno', 1, 2.6, 0]]);
    const [juno] = units;
    cast('E', 3, 0);
    run(world, 0.45);
    expect(juno.motion).not.toBeNull();
    strike(world, juno, hero);
    run(world, 0.05);
    // Death ends every motion without its last step, so the prey waits for its own end.
    expect(hero.alive).toBe(false);
    run(world, 0.8);
    expect(hasStatus(juno, 'stun')).toBe(false);
  });

  it('Lights Out: enemies inside see only what is close, and everybody in it glows', () => {
    const { world, heroes } = startMatch([
      ['kessrith', 0, 'wild'],
      ['juno', 1, 'low'],
    ]);
    const [kessrith, juno] = heroes;
    world.setLevel(kessrith, 6);
    place(world, kessrith, 0, 0);
    place(world, juno, 6, 0);
    run(world, 0.3);
    expect(canSee(world, 1, kessrith)).toBe(true);
    const sight = juno.stats.sight;
    world.issue(kessrith.id, { type: 'cast', slot: 'R', x: 2, y: 0 });
    run(world, 1.6);
    expect(juno.stats.sight).toBeCloseTo(sight * 0.35);
    expect(canSee(world, 1, kessrith)).toBe(false);
    expect(canSee(world, 0, juno)).toBe(true);
    expect(readMark(juno.marks, 'glow')).toBe(1);
    place(world, juno, 3, 0);
    run(world, 0.2);
    expect(canSee(world, 1, kessrith)).toBe(true);
    run(world, 5);
    expect(juno.stats.sight).toBeCloseTo(sight);
  });
});
