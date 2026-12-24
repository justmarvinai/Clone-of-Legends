/** What bots know, estimate, dodge and pick. Whole minutes of play are in `bots.test.ts`. */
import { describe, expect, it } from 'vitest';
import { champions, content } from '../content/index.ts';
import { draft, joinersOf } from '../content/lineup.ts';
import { removeEffect } from '../sim/core/effects.ts';
import { ROLES } from '../sim/core/hero.ts';
import { TIER } from '../sim/core/mapdef.ts';
import { Rng } from '../sim/core/rng.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { giveExperience, neededFor } from '../sim/systems/economy.ts';
import { launchLine } from '../sim/systems/projectiles.ts';
import { updateGuards } from '../sim/systems/structures.ts';
import { canSee } from '../sim/systems/vision.ts';
import { Director } from './director.ts';
import { type Fighter, outcome } from './estimate.ts';
import { fillTeams } from './lineup.ts';
import { profileOf } from './profiles/index.ts';
import { LEVELS, type Level, levelOf, SKILLS } from './skill.ts';

function setUp(seed: number, level: Level = 'adept', human = false) {
  const world = new World(content, { seed, map: 'meridian' });
  const player = human ? world.join('juno', 0, 'low', profileOf('juno').loadout('low')) : null;
  fillTeams(world, seed);
  const humans = player ? [player.id] : [];
  return { world, player, director: new Director(world, seed, { levels: [level, level], humans }) };
}

function play(world: World, director: Director, seconds: number, each: () => void = () => {}): void {
  const end = world.time + seconds;
  while (world.time < end) {
    world.events.length = 0;
    director.update(world);
    world.step();
    director.listen(world);
    each();
  }
}

function put(world: World, unit: Unit, x: number, y: number): void {
  world.grid.nearestWalkable(x, y, unit.def.radius, unit);
  unit.path.length = 0;
}

describe('lineup', () => {
  it('gives every seat to somebody else, and the same people for the same seed', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { world } = setUp(seed);
      expect(new Set(world.heroes.map(({ def }) => def.id)).size).toBe(10);
      for (const team of [0, 1]) {
        const names = world.heroes.filter((unit) => unit.team === team).map(({ def }) => def.id);
        expect(new Set(names).size).toBe(5);
      }
      expect(setUp(seed).world.heroes.map(({ def }) => def.id)).toEqual(
        world.heroes.map(({ def }) => def.id),
      );
    }
  });

  it('leaves the champion of the player to the player', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const lineup = draft(['high', 'wild', 'mid', 'support'], ['juno'], new Rng(seed));
      expect(lineup).not.toContain('juno');
    }
  });

  it('can be told before the match begins', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { world } = setUp(seed);
      expect(joinersOf([], seed).map(({ champion }) => champion)).toEqual(
        world.heroes.map(({ def }) => def.id),
      );
    }
  });

  it('has a profile with builds for every champion and role', () => {
    for (const { id } of champions) {
      expect(profileOf(id).champion).toBe(id);
      for (const role of ROLES) expect(profileOf(id).loadout(role).oaths).toHaveLength(3);
    }
  });
});

describe('levels', () => {
  it('get better step by step, and differ in nothing but skill', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      const worse = SKILLS[LEVELS[i - 1]];
      const better = SKILLS[LEVELS[i]];
      for (const key of ['reaction', 'aimError', 'pause', 'error', 'slips'] as const) {
        expect(better[key], key).toBeLessThan(worse[key]);
      }
      for (const key of ['dodge', 'lead', 'kite', 'timing', 'lastHits'] as const) {
        expect(better[key], key).toBeGreaterThan(worse[key]);
      }
    }
    // Nobody reacts faster than a very good human.
    expect(SKILLS.master.reaction).toBeGreaterThanOrEqual(0.2);
    expect(levelOf('nonsense')).toBe('adept');
  });

  it('start with the same gold and stats', () => {
    const facts = LEVELS.map((level) =>
      setUp(4, level).world.heroes.map(({ hero, stats }) => [hero!.gold, stats.health, stats.attack]),
    );
    for (const other of facts) expect(other).toEqual(facts[0]);
  });
});

describe('estimate of a fight', () => {
  const fighter = (change: Partial<Fighter> = {}): Fighter => ({
    ...{ body: 1500, steady: 100, burst: 400, hold: 0.5, delay: 0 },
    ...change,
  });

  it('is even between equals and follows numbers, health and help on the way', () => {
    const even = outcome([fighter()], [fighter()]);
    expect(even).toBeCloseTo(0.5, 1);
    expect(outcome([fighter(), fighter()], [fighter()])).toBeGreaterThan(0.7);
    expect(outcome([fighter({ body: 500 })], [fighter()])).toBeLessThan(0.35);
    const late = outcome([fighter(), fighter({ delay: 6 })], [fighter()]);
    expect(late).toBeGreaterThan(even);
    expect(late).toBeLessThan(outcome([fighter(), fighter()], [fighter()]));
  });
});

describe('what a team knows', () => {
  it('ends at the edge of its sight: later it only remembers', () => {
    const { world, director } = setUp(2);
    play(world, director, 5);
    const rival = world.heroes.find(({ team }) => team === 1)!;
    const { senses } = director.teams[0];
    const friend = world.heroes.find(({ team }) => team === 0)!;
    put(world, friend, 0, 60);
    put(world, rival, 6, 60);
    // The land is looked over ten times per second.
    for (let i = 0; i < 7; i++) world.step();
    senses.look(world);
    expect(senses.sees(rival)).toBe(true);
    const { x, y } = senses.memory.get(rival.id)!;
    put(world, rival, 60, -40);
    rival.health = 1;
    for (let i = 0; i < 40; i++) world.step();
    senses.look(world);
    expect(senses.sees(rival)).toBe(false);
    const memory = senses.memory.get(rival.id)!;
    expect(Math.hypot(memory.x - x, memory.y - y)).toBeLessThan(2);
    expect(memory.health).toBeGreaterThan(0.9);
    // It could be anywhere around by now, and most likely it is not exactly here.
    world.tick += 60 * 20;
    world.time += 20;
    expect(senses.presence(world, rival, x, y, 10)).toBeLessThan(0.5);
  });

  it('is all it acts on: no order ever names an enemy out of sight', () => {
    const { world, director } = setUp(6, 'master');
    const issue = world.issue.bind(world);
    const seen = new Map<string, number>();
    let checked = 0;
    world.issue = (id, command) => {
      const target = 'target' in command && command.target ? world.unit(command.target) : undefined;
      const unit = world.unit(id)!;
      if (unit.hero && target && target.team !== unit.team && command.type !== 'ping') {
        const at = seen.get(`${unit.team} ${target.id}`) ?? -1;
        // Everybody looks around ten times per second.
        expect(world.time - at, `${unit.def.id} ${command.type}`).toBeLessThan(0.12);
        checked++;
      }
      return issue(id, command);
    };
    play(world, director, 150, () => {
      for (const unit of world.units) {
        for (const team of [0, 1] as const) {
          if (unit.team !== team && canSee(world, team, unit)) seen.set(`${team} ${unit.id}`, world.time);
        }
      }
    });
    expect(checked).toBeGreaterThan(300);
  }, 30_000);
});

describe('dodging', () => {
  /** Share of straight shots that miss somebody of a level who is on the way to the lane. */
  const missed = (level: Level): number => {
    let misses = 0;
    for (let seed = 1; seed <= 14; seed++) {
      const { world, director } = setUp(seed, level);
      play(world, director, 1);
      const shooter = world.heroes.find(({ team, hero }) => team === 0 && hero!.role === 'mid')!;
      const bot = director.bots.find(({ unit, hero }) => unit.team === 1 && hero.role === 'mid')!;
      put(world, shooter, -6, 0);
      put(world, bot.unit, 6, 0);
      bot.unit.health = bot.unit.stats.health;
      // Nobody has the wind of the Hearth at its back out here.
      removeEffect(world, bot.unit, 'buff.hearthwind');
      let struck = false;
      const { x, y } = bot.unit;
      const gap = Math.hypot(x - shooter.x, y - shooter.y);
      launchLine(world, shooter, {
        ...{ dirX: (x - shooter.x) / gap, dirY: (y - shooter.y) / gap },
        ...{ speed: 14, range: 20, radius: 0.5, visual: 'test' },
        onPierce: (_world, _shot, target) => {
          struck ||= target === bot.unit;
          return true;
        },
      });
      play(world, director, 1.4);
      if (!struck) misses++;
    }
    return misses / 14;
  };

  it('is much better at the top than at the bottom', () => {
    expect(missed('master')).toBeGreaterThan(missed('novice') + 0.2);
  }, 30_000);
});

describe('pings of the player', () => {
  it('are answered, and an ally comes when it can', () => {
    const { world, director, player } = setUp(8, 'adept', true);
    play(world, director, 70);
    const mate = director.bots.find(({ unit, hero }) => unit.team === 0 && hero.role === 'support')!;
    put(world, player!, -30, -62);
    put(world, mate.unit, -48, -52);
    const answers: string[] = [];
    world.issue(player!.id, { type: 'ping', ping: 'help', x: -30, y: -62 });
    play(world, director, 3, () => {
      for (const event of world.events) {
        if (event.type === 'ping' && event.unit !== player!.id) answers.push(event.ping);
      }
    });
    expect(answers.length).toBeGreaterThan(0);
    // One answer is enough, a choir would be a nuisance.
    expect(answers.length).toBeLessThanOrEqual(2);
  }, 20_000);
});

describe('skill points', () => {
  it('go into every ability once before the best one grows', () => {
    const { world, director } = setUp(4, 'adept');
    play(world, director, 1);
    const { rules } = world.match!;
    for (const unit of world.heroes) {
      while (unit.level < 3) giveExperience(world, rules, unit, neededFor(rules, unit.level));
    }
    play(world, director, 2);
    for (const { hero, abilities } of world.heroes) {
      const ranks = abilities.filter(({ slot }) => 'QWE'.includes(slot)).map(({ rank }) => rank);
      expect(ranks, hero!.role).toEqual([1, 1, 1]);
      expect(hero!.points).toBe(0);
    }
  });
});

describe('a lost duel in the lane', () => {
  /** Minute 4: two against one in the lane, and the one has less than half of its health. */
  const leaves = (level: Level) => {
    const { world, director } = setUp(5, level);
    play(world, director, 1);
    world.tick = 240 * 60;
    world.time = 240;
    const line = director.teams[0].lanes[1];
    const bot = director.bots.find(({ unit, hero }) => unit.team === 0 && hero.role === 'mid')!;
    const rivals = world.heroes.filter((unit) => unit.team === 1).slice(0, 2);
    let left = 0;
    for (let i = 0; i < 60; i++) {
      put(world, bot.unit, line.point(line.length / 2).x, 0);
      rivals.forEach((rival, k) => {
        put(world, rival, line.point(line.length / 2).x + 7, k * 3 - 1);
        rival.health = rival.stats.health;
      });
      bot.unit.health = bot.unit.stats.health * 0.4;
      play(world, director, 1 / 60);
      if (bot.retreating) left++;
    }
    return left > 20;
  };

  it('is left in time by the best players, and too late by the others', () => {
    expect(leaves('master')).toBe(true);
    expect(leaves('adept')).toBe(false);
  }, 20_000);
});

describe('the base in danger', () => {
  /** Three enemies near the last buildings of the other side, everybody else far away. Who is called home? */
  const called = (level: Level) => {
    const { world, director } = setUp(3, level);
    play(world, director, 1);
    const [team] = director.teams;
    world.tick = 1200 * 60;
    world.time = 1200;
    for (const unit of world.match!.structures) {
      if (unit.team !== 0 || unit.spawn.lane !== 0) continue;
      unit.alive = false;
      unit.respawnAt = world.time + 200;
    }
    updateGuards(world.match!);
    const rivals = world.heroes.filter((unit) => unit.team === 1).slice(0, 3);
    const core = world.match!.structures.find(
      ({ team: side, spawn }) => side === 0 && spawn.tier === TIER.core,
    )!;
    rivals.forEach((rival, i) => {
      put(world, rival, core.x + 16, core.y + i * 2);
    });
    team.bots.forEach((bot, i) => {
      put(world, bot.unit, 30 + i * 2, 62);
    });
    for (let i = 0; i < 90; i++) {
      for (const rival of rivals) rival.health = rival.stats.health;
      play(world, director, 1 / 60);
    }
    return { objective: team.objective, team };
  };

  it('calls the best players home before the first blow falls', () => {
    const { objective, team } = called('master');
    expect(objective.kind).toBe('defend');
    expect(team.party.size).toBeGreaterThanOrEqual(3);
    // From the other half of the map the way over the Hearth is the shorter one.
    expect(team.bots.some(({ unit }) => unit.cast?.ability.slot === 'B')).toBe(true);
  }, 20_000);

  /** Minute 20. The way over the High Road is open for one side, `cores` too. Everybody stands where `place` says. */
  const open = (
    level: Level,
    side: 0 | 1,
    cores: boolean,
    place: (unit: Unit, seat: number) => number[],
    back = 0,
  ) => {
    const { world, director } = setUp(3, level);
    play(world, director, 1);
    world.tick = 1200 * 60;
    world.time = 1200;
    for (const unit of world.match!.structures) {
      const inTheWay = unit.spawn.lane === 0 || (cores && unit.spawn.tier === TIER.core);
      if (unit.team === side || !inTheWay) continue;
      unit.alive = false;
      unit.respawnAt = world.time + 200;
    }
    updateGuards(world.match!);
    world.heroes.forEach((unit, i) => {
      const [x, y] = place(unit, i % 5);
      put(world, unit, x, y);
      // Three of the others have fallen and will be back in so many seconds.
      if (back === 0 || unit.team === side || i % 5 > 2) return;
      unit.alive = false;
      unit.respawnAt = world.time + back;
    });
    for (let i = 0; i < 90; i++) {
      for (const unit of world.heroes) if (unit.alive) unit.health = unit.stats.health;
      play(world, director, 1 / 60);
    }
    return director.teams;
  };

  it('keeps everybody at an open Daywell as long as an enemy is there, even before a blow falls', () => {
    // Dusk has broken everything and stands in the door of dawn, whose champions are far out.
    const [dawn] = open('adept', 1, true, ({ team }, seat) =>
      team === 1 ? [-92, seat * 2 - 4] : [30 + seat * 2, 62],
    );
    expect(dawn.objective.kind).toBe('defend');
    expect(dawn.party.size).toBe(5);
  }, 20_000);

  it('is not left again when those who could defend it are at the other end of the map', () => {
    // All ten are alive. Three of dusk are at an inner tower of dawn while dawn walks into their base.
    const [dawn] = open('veteran', 0, false, ({ team }, seat) =>
      team === 0 ? [88, 40 + seat * 2] : seat < 3 ? [-60, 56 + seat * 2] : [110, seat * 2 - 7],
    );
    expect(dawn.objective).toEqual({ kind: 'push', lane: 0 });
    expect(dawn.finishing).toBe(true);
  }, 20_000);

  it('is only worth the long way when the fallen are still gone on arrival', () => {
    const ends = (back: number) => {
      const place = ({ team }: Unit, seat: number) =>
        team === 0 ? [-60, 52 + seat * 2] : [110, seat * 2 - 4];
      return open('master', 0, false, place, back)[0].finishing;
    };
    expect(ends(15)).toBe(false);
    expect(ends(80)).toBe(true);
  }, 20_000);
});

describe('allies of a player', () => {
  it('leave the last hits near the player to the player', () => {
    // The same lane twice: once a player stands in the middle of the wave, once nobody does.
    const taken = [true, false].map((human) => {
      const { world, director, player } = setUp(1, 'veteran', true);
      const mate = director.bots.find(({ unit, hero }) => unit.team === 0 && hero.role === 'high')!;
      const line = director.teams[0].lanes[0];
      const { x, y } = line.point(line.length / 2);
      let close = 0;
      play(world, director, 170, () => {
        // Pinned to the place where the waves meet, and too well to be driven away.
        if (human) Object.assign(player!, { x, y: y - 2, health: player!.stats.health });
        for (const event of world.events) {
          if (event.type !== 'death' || event.killer !== mate.unit.id) continue;
          if (Math.hypot(event.x - x, event.y - y + 2) < 7) close++;
        }
      });
      return close;
    });
    expect(taken[0]).toBe(0);
    expect(taken[1]).toBeGreaterThan(2);
  }, 40_000);
});
