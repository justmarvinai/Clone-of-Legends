import { describe, expect, it } from 'vitest';
import { makeWorld, ofType, run } from '../testkit.ts';
import { critStep, mitigation, rollCrit } from './damage.ts';

const duel = () => {
  const world = makeWorld([
    { def: 'archer', team: 0, x: 0, y: 0 },
    { def: 'target', team: 1, x: 5, y: 0 },
  ]);
  return { world, archer: world.units[0], target: world.units[1] };
};

describe('attacks', () => {
  it('hit after wind-up and flight, then repeat at the attack rate', () => {
    const { world, archer, target } = duel();
    world.issue(archer.id, { type: 'attack', target: target.id });
    const events = run(world, 3.1);
    expect(ofType(events, 'attackLaunch')).toHaveLength(3);
    expect(target.health).toBeCloseTo(500 - 300);
  });

  it('are cancelled by moving during the wind-up, without using up the attack', () => {
    const { world, archer, target } = duel();
    world.issue(archer.id, { type: 'attack', target: target.id });
    run(world, 0.1);
    world.issue(archer.id, { type: 'move', x: -5, y: 0 });
    const events = run(world, 0.5);
    expect(ofType(events, 'attackCancel')).toHaveLength(1);
    expect(target.health).toBe(500);
    expect(archer.attackReadyAt).toBeLessThanOrEqual(world.time);
  });

  it('allow kiting: moving during the recovery costs no attacks', () => {
    const { world, archer, target } = duel();
    let launched = 0;
    for (let i = 0; i < 4; i++) {
      world.issue(archer.id, { type: 'attack', target: target.id });
      launched += ofType(run(world, 0.25), 'attackLaunch').length;
      world.issue(archer.id, { type: 'move', x: i % 2 ? 0 : -1, y: 0 });
      run(world, 0.75);
    }
    expect(launched).toBe(4);
  });

  it('are not restarted by repeated clicks on the same target', () => {
    const { world, archer, target } = duel();
    let launched = 0;
    for (let i = 0; i < 20; i++) {
      world.issue(
        archer.id,
        i % 2 ? { type: 'attack', target: target.id } : { type: 'attackMove', x: 5, y: 0 },
      );
      launched += ofType(run(world, 0.05), 'attackLaunch').length;
    }
    expect(launched).toBe(1);
  });

  it('chase a target that is out of range', () => {
    const { world, archer, target } = duel();
    archer.x = -12;
    world.issue(archer.id, { type: 'attack', target: target.id });
    run(world, 4);
    expect(target.health).toBeLessThan(500);
    expect(archer.x).toBeLessThan(target.x - 6);
  });

  it('attack-move picks the enemy at the click before the closest one', () => {
    const world = makeWorld([
      { def: 'archer', team: 0, x: 0, y: 0 },
      { def: 'target', team: 1, x: 3, y: 0 },
      { def: 'target', team: 1, x: 5, y: 3 },
    ]);
    world.issue(world.units[0].id, { type: 'attackMove', x: 5, y: 3 });
    run(world, 0.6);
    expect(world.units[1].health).toBe(500);
    expect(world.units[2].health).toBeLessThan(500);
  });
});

describe('damage', () => {
  it('is reduced by resistance after pierce', () => {
    expect(mitigation(100, 0, 0)).toBeCloseTo(0.5);
    expect(mitigation(100, 0.4, 10)).toBeCloseTo(100 / 150);
    expect(mitigation(10, 0, 30)).toBe(1);
  });

  it('crits at the stated rate, without long dry streaks', () => {
    const { world, archer } = duel();
    archer.stats.crit = 0.25;
    let crits = 0;
    let dry = 0;
    let longest = 0;
    for (let i = 0; i < 20000; i++) {
      if (rollCrit(world, archer)) {
        crits++;
        dry = 0;
      } else {
        longest = Math.max(longest, ++dry);
      }
    }
    expect(crits / 20000).toBeCloseTo(0.25, 1.7);
    expect(longest).toBeLessThanOrEqual(Math.ceil(1 / critStep(0.25)));
  });
});
