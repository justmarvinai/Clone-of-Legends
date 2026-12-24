import { describe, expect, it } from 'vitest';
import { TIER } from '../../sim/core/mapdef.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { ofType, run } from '../../sim/testkit.ts';
import { act, place, skipTo, startMatch, strike } from '../testkit.ts';
import { rules } from './rules.ts';

/** A building of the middle lane, or one that belongs to no lane. */
const tower = (world: World, team: number, tier: number): Unit =>
  world.match!.structures.find(
    ({ team: owner, spawn }) =>
      owner === team && spawn.tier === tier && (tier >= TIER.core || spawn.lane === 1),
  )!;

/** Breaks a building, whatever protects it. */
function raze(world: World, by: Unit, unit: Unit): void {
  unit.guarded = false;
  unit.health = 1;
  strike(world, by, unit, 1e6);
}

describe('structures', () => {
  it('fall from the outside to the inside', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    const { outer, inner, gate, beacon, core, daywell } = TIER;
    const open = (tier: number) => !tower(world, 1, tier).guarded;
    expect([outer, inner, gate, beacon, core, daywell].map(open)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    strike(world, juno, tower(world, 1, inner));
    expect(tower(world, 1, inner).alive).toBe(true);
    raze(world, juno, tower(world, 1, outer));
    expect(open(inner)).toBe(true);
    raze(world, juno, tower(world, 1, inner));
    raze(world, juno, tower(world, 1, gate));
    expect([open(beacon), open(core)]).toEqual([true, false]);
    raze(world, juno, tower(world, 1, beacon));
    expect([open(core), open(daywell)]).toEqual([true, false]);
    for (const unit of world.match!.structures) {
      if (unit.team === 1 && unit.spawn.tier === core) raze(world, juno, unit);
    }
    expect(open(daywell)).toBe(true);
    raze(world, juno, tower(world, 1, daywell));
    expect(world.match!.winner).toBe(0);
    expect(ofType(world.events, 'victory')).toEqual([{ type: 'victory', team: 0, surrender: false }]);
  });

  it('pay for cracks and for the fall', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'mid'],
      ['brannoch', 0, 'high'],
    ]);
    const [juno, far] = heroes;
    const outer = tower(world, 1, TIER.outer);
    place(world, juno, outer.x - 12, outer.y);
    outer.health = outer.stats.health * 0.6;
    run(world, 0.1);
    expect(juno.hero!.gold).toBe(rules.startGold + rules.structures.crackGold);
    raze(world, juno, outer);
    const { local, team } = rules.structures.towerGold;
    expect(juno.hero!.gold).toBe(rules.startGold + rules.structures.crackGold + local + team);
    expect(far.hero!.gold).toBe(rules.startGold + team);
  });

  it('shrug off abilities, and most of an attack without own minions close by', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    const outer = tower(world, 1, TIER.outer);
    const lost = (hit: () => void) => {
      outer.health = outer.stats.health;
      hit();
      return outer.stats.health - outer.health;
    };
    const alone = lost(() => strike(world, juno, outer, 300));
    world.spawn({ def: 'shieldhand.dawn', team: 0, x: outer.x - 4, y: outer.y });
    const escorted = lost(() => strike(world, juno, outer, 300));
    expect(escorted).toBeCloseTo(300);
    expect(alone).toBeCloseTo(300 * 0.34);
  });

  it('light a Beacon again after a while, and send Zealots until then', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    for (const tier of [TIER.outer, TIER.inner, TIER.gate, TIER.beacon])
      raze(world, juno, tower(world, 1, tier));
    const beacon = tower(world, 1, TIER.beacon);
    const zealots = () => world.units.filter(({ def }) => def.id === 'zealot.dawn').length;
    run(world, 31);
    expect(zealots()).toBe(1);
    beacon.respawnAt = world.time + 1;
    run(world, 1.1);
    expect(beacon.alive).toBe(true);
    expect(tower(world, 1, TIER.core).guarded).toBe(true);
  });
});

describe('the Hearth', () => {
  it('sends everybody off with a wind that ends with the first blow or after a while', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'mid'],
      ['juno', 1, 'mid'],
    ]);
    const [juno, foe] = heroes;
    const home = world.map.match!.hearths[0];
    const calm = juno.stats.moveSpeed;
    place(world, juno, home.x, home.y);
    run(world, 0.2);
    const { duration } = rules.hearth.wind;
    expect(juno.stats.moveSpeed).toBeGreaterThan(calm * 1.45);
    place(world, juno, home.x + 60, 0);
    run(world, duration - 0.5);
    expect(juno.stats.moveSpeed).toBeGreaterThan(calm * 1.4);
    run(world, 1);
    expect(juno.stats.moveSpeed).toBeLessThan(calm * 1.2);

    place(world, juno, home.x, home.y);
    run(world, 0.2);
    place(world, juno, home.x + 60, 0);
    strike(world, foe, juno, 10);
    run(world, 0.1);
    expect(juno.stats.moveSpeed).toBeLessThan(calm * 1.2);
  });
});

describe('an old match', () => {
  it('leaves Beacons dark and the core open', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    skipTo(world, rules.structures.relightUntil + 1);
    for (const tier of [TIER.outer, TIER.inner, TIER.gate, TIER.beacon])
      raze(world, juno, tower(world, 1, tier));
    expect(tower(world, 1, TIER.beacon).respawnAt).toBe(Infinity);
    run(world, 1);
    expect(tower(world, 1, TIER.core).guarded).toBe(false);
  });

  it('makes walls crumble, a little more every minute', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    const outer = tower(world, 1, TIER.outer);
    world.spawn({ def: 'shieldhand.dawn', team: 0, x: outer.x - 4, y: outer.y });
    const lost = () => {
      outer.health = outer.stats.health;
      strike(world, juno, outer, 300);
      return outer.stats.health - outer.health;
    };
    world.time = 10 * 60;
    expect(lost()).toBeCloseTo(300);
    world.time = 23 * 60;
    const later = lost();
    expect(later).toBeGreaterThan(450);
    world.time = 30 * 60;
    expect(lost()).toBeGreaterThan(later);
  });
});

describe('towers', () => {
  it('shoot minions first, but answer when a champion of their side is hurt', () => {
    const { world, heroes } = startMatch([
      ['brannoch', 0, 'mid'],
      ['juno', 1, 'mid'],
    ]);
    const [attacker, victim] = heroes;
    const outer = tower(world, 1, TIER.outer);
    place(world, attacker, outer.x - 7, outer.y);
    place(world, victim, outer.x - 5, outer.y + 3);
    const minion = world.spawn({ def: 'ram.dawn', team: 0, x: outer.x - 6, y: outer.y - 2 });
    minion.stats.moveSpeed = 0;
    run(world, 0.5);
    expect(outer.target).toBe(minion.id);
    strike(world, attacker, victim, 10);
    run(world, 0.5);
    expect(outer.target).toBe(attacker.id);
  });
});

describe('monsters', () => {
  const campAt = (world: World, name: string) => world.match!.camps.find(({ spot }) => spot.camp === name)!;

  it('arrive after a minute, give their buff to the killer and return', () => {
    const { world, heroes } = startMatch([['brannoch', 0, 'wild']]);
    const [hunter] = heroes;
    const camp = campAt(world, 'thornmane');
    expect(camp.units).toHaveLength(0);
    skipTo(world, rules.campsFrom);
    run(world, 0.1);
    expect(camp.units).toHaveLength(1);
    strike(world, hunter, camp.units[0]);
    expect(hunter.effects.some(({ def }) => def.id === 'buff.wildfire')).toBe(true);
    expect(hunter.hero!.camps).toBe(1);
    skipTo(world, world.time + rules.camps.thornmane.respawn - 1);
    run(world, 0.5);
    expect(camp.units).toHaveLength(0);
    run(world, 1);
    expect(camp.units).toHaveLength(1);
  });

  it('go home and recover when somebody drags them away', () => {
    const { world, heroes } = startMatch([['juno', 0, 'wild']]);
    const [juno] = heroes;
    skipTo(world, rules.campsFrom);
    run(world, 0.1);
    const [beast] = campAt(world, 'mosshorn').units;
    place(world, juno, beast.x + 3, beast.y);
    strike(world, juno, beast, 200);
    run(world, 0.5);
    expect(beast.target).toBe(juno.id);
    place(world, juno, -120, 0);
    run(world, 7);
    expect(beast.health).toBe(beast.stats.health);
    expect(Math.hypot(beast.x - beast.memory.homeX, beast.y - beast.memory.homeY)).toBeLessThan(1);
  });

  it('let the winners of the Colossus choose between two Sigils', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'mid'],
      ['brannoch', 0, 'wild'],
    ]);
    const [juno, other] = heroes;
    const match = world.match!;
    for (let round = 0; round < 2; round++) {
      skipTo(world, Math.max(world.time, match.colossus.nextAt));
      run(world, 0.1);
      strike(world, juno, match.colossus.unit!);
      const { options } = match.teams[0].choice!;
      expect(new Set(options).size).toBeGreaterThan(0);
      if (round === 0) {
        act(world, other, { type: 'choose', sigil: options[1] });
        expect(match.teams[0].sigils).toEqual([options[1]]);
      } else {
        // Nobody answers: the first one it is.
        run(world, rules.colossus.choiceTime + 0.1);
        expect(match.teams[0].sigils).toHaveLength(2);
      }
      expect(match.teams[0].choice).toBeNull();
      for (const unit of heroes) expect(unit.effects.some(({ key }) => key.startsWith('sigil.'))).toBe(true);
    }
  });

  it('make the Eclipse strengthen everybody who is alive', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'mid'],
      ['brannoch', 0, 'wild'],
    ]);
    const match = world.match!;
    skipTo(world, rules.eclipse.first);
    run(world, 0.1);
    strike(world, heroes[0], match.eclipse.unit!);
    expect(match.teams[0].eclipseUntil).toBeGreaterThan(world.time);
    for (const unit of heroes)
      expect(unit.effects.some(({ def }) => def.id.startsWith('buff.eclipse'))).toBe(true);
  });

  it('turn the Siegeback into a helper that marches against towers', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    skipTo(world, rules.siegeback.first);
    run(world, 0.1);
    strike(world, heroes[0], world.match!.siegeback.unit!);
    run(world, 2);
    const tame = world.units.find(({ def }) => def.id === 'siegeback.dawn')!;
    const from = { x: tame.x, y: tame.y };
    run(world, 6);
    expect(tame.team).toBe(0);
    expect(Math.hypot(tame.x - from.x, tame.y - from.y)).toBeGreaterThan(3);
  });
});

it('only allows to give up after a while', () => {
  const { world, heroes } = startMatch([['juno', 0, 'mid']]);
  act(world, heroes[0], { type: 'surrender' });
  expect(world.match!.winner).toBe(-1);
  skipTo(world, rules.surrenderFrom);
  act(world, heroes[0], { type: 'surrender' });
  expect(world.match!.winner).toBe(1);
  const lit = world.units.filter(({ def, alive }) => def.id.startsWith('daywell') && alive);
  expect(lit.map(({ team }) => team)).toEqual([1]);
  expect(world.match!.teams[1].towers).toBe(0);
});
