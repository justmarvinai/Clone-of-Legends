import type { Command } from '../sim/core/commands.ts';
import type { Slot } from '../sim/core/constants.ts';
import { atRank } from '../sim/core/defs.ts';
import type { Hero } from '../sim/core/hero.ts';
import { hypot } from '../sim/core/math.ts';
import type { Rng } from '../sim/core/rng.ts';
import { abilityIn, type Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { inAttackRange } from '../sim/systems/combat.ts';
import { canLearn, rankCap } from '../sim/systems/levels.ts';
import { canCast, canDash, currentSpeed } from '../sim/systems/status.ts';
import type { Fight } from './fight.ts';
import type { Job } from './jobs.ts';
import { isFencedOff, isScreened, thisSide } from './obstacles.ts';
import { profileOf } from './profiles/index.ts';
import type { Moment, Profile, Tools } from './profiles/profile.ts';
import { pickTemperament, type Skill, type Temperament } from './skill.ts';
import type { Team } from './team.ts';

/** Seconds between two abilities of one bot. */
const BETWEEN_CASTS = 0.3;
/** Length of the small steps while it waits. */
const SWAY = 1.1;
/** As close as it gets when others already stand at the place to wait at. */
const CROWDED = 3;

/** A minion that is about to fall to one more blow. */
export interface Strike {
  target: number;
  /** Damage of the blow. */
  harm: number;
}

/** One champion played by the computer. It acts through commands and knows what its team knows. */
export class Bot {
  readonly unit: Unit;
  readonly hero: Hero;
  readonly profile: Profile;
  readonly skill: Skill;
  readonly temper: Temperament;
  readonly team: Team;
  readonly rng: Rng;
  /** Lane it belongs to, -1 for the hunter in the wild. */
  readonly lane: number;

  /** What it is doing right now, for the log and the debug view. */
  doing = 'start';
  retreating = false;
  /** Plan for the next seconds, and how much it liked all the others. */
  job: Job = { kind: 'lane', score: 0, lane: -1, x: 0, y: 0, target: 0 };
  scores: { name: string; score: number }[] = [];
  /** Estimate of the last look around. */
  fight: Fight | null = null;

  /** Whom the hands work on between two thoughts. */
  foe: Unit | null = null;
  foeUntil = 0;
  /** Where it steps while the weapon is not ready, and whether it bothers to this time. */
  spot: { x: number; y: number } | null = null;
  steps = false;
  strike: Strike | null = null;
  dodgingUntil = 0;
  dodged = 0;
  readonly rolls = new Map<string, boolean>();

  /** Changes from time to time: now careful, now bold. Added to the estimate of every fight. */
  mood = 0;
  private moodUntil = 0;
  /** Not paying attention: walks too far, comes late. */
  carelessUntil = 0;
  private nextCast = 0;
  /** Next time it thinks about its job. */
  planAt = 0;
  /** Stays in a fight it has begun, unless it goes really wrong. */
  committedUntil = 0;
  /** Hits the other champion in a lane now and then: end of this moment, and begin of the next. */
  tradeUntil = 0;
  /** Has just backed off from a hopeless fight and does not walk straight back into it. */
  waryUntil = 0;
  tradeAt = 0;
  /** Gold in hand at the last look into the shop. Only fresh gold is worth another way home. */
  purse = 0;
  private kills = 0;
  private proudUntil = 0;
  private swayAt = 0;
  /** Next time it may think about Lanterns. */
  lanternAt = 0;

  constructor(unit: Unit, team: Team, skill: Skill, rng: Rng) {
    this.unit = unit;
    this.hero = unit.hero!;
    this.profile = profileOf(unit.def.id);
    this.skill = skill;
    this.team = team;
    this.rng = rng;
    this.temper = pickTemperament(rng);
    this.lane = team.laneOf(this.hero.role);
  }

  /** Nobody plays the same way for a whole match. */
  feel(world: World): void {
    if (world.time < this.moodUntil) return;
    const { rng, skill, temper } = this;
    const span = rng.range(12, 40);
    this.moodUntil = world.time + span;
    this.mood = temper.courage + rng.range(-skill.error, skill.error * 1.3);
    if (rng.next() < skill.slips) this.carelessUntil = world.time + span * 0.5;
  }

  /** Whether it takes a double for the real one. Decided once for each of them. */
  fallsFor(world: World, double: Unit): boolean {
    if (world.time - double.bornAt < this.skill.reaction) return false;
    const key = `double${double.id}`;
    let fooled = this.rolls.get(key);
    if (fooled === undefined) {
      fooled = this.rng.next() < this.skill.trusting;
      this.rolls.set(key, fooled);
    }
    // Nobody can miss that a blow took much more than it should.
    return fooled && double.health > double.stats.health * 0.35;
  }

  isCareless(world: World): boolean {
    return world.time < this.carelessUntil;
  }

  /** A takedown without help, and nobody around who could answer: time to show off, sometimes. */
  boasts(world: World, foes: number): boolean {
    const { hero, unit } = this;
    const fresh = hero.kills > this.kills;
    this.kills = hero.kills;
    if (foes > 0 || this.retreating) this.proudUntil = 0;
    else if (fresh && !unit.cast && this.rng.next() < 0.3) {
      this.proudUntil = world.time + 2.2;
      this.order(world, { type: 'taunt' });
    }
    return world.time < this.proudUntil;
  }

  order(world: World, command: Command): void {
    world.issue(this.unit.id, command);
  }

  /** Walks somewhere, without repeating the same order all the time. */
  walk(world: World, x: number, y: number, slack = 0.8): void {
    const { unit } = this;
    if (unit.attackHitsAt > 0) return;
    if (world.zones.length > 0) ({ x, y } = thisSide(world, this, x, y));
    if (hypot(unit.x - x, unit.y - y) < slack) {
      // Also ends the fighting that goes on by itself after a target has fallen.
      if (unit.order !== 'idle' && !unit.moving) this.order(world, { type: 'stop' });
      return;
    }
    if (unit.order === 'move' && hypot(unit.orderX - x, unit.orderY - y) < slack) return;
    this.order(world, { type: 'move', x, y });
  }

  /** Lowers the weapon. A champion goes on striking by itself, even at the next one after a target has fallen. */
  rest(world: World): void {
    const { order, attackHitsAt } = this.unit;
    if (order !== 'idle' && attackHitsAt === 0) this.order(world, { type: 'stop' });
  }

  /** Waits at a place like somebody with a restless mouse: small steps, never like a statue. */
  linger(world: World, x: number, y: number, slack = 1.2): void {
    const gap = hypot(this.unit.x - x, this.unit.y - y);
    if (gap > slack + SWAY) {
      const { order, stillTime } = this.unit;
      // Friends stand all over the place: close enough, then.
      if (gap > slack + CROWDED || order !== 'idle' || stillTime < 0.3) {
        this.walk(world, x, y, slack);
        return;
      }
      ({ x, y } = this.unit);
    }
    if (world.time < this.swayAt) {
      if (this.unit.order !== 'move') this.rest(world);
      return;
    }
    this.swayAt = world.time + this.rng.range(0.9, 2.6);
    for (let i = 0; i < 8; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      // Rocks or friends all over the place: then around the own feet.
      const middle = i < 5 ? { x, y } : this.unit;
      const spotX = middle.x + Math.cos(angle) * SWAY;
      const spotY = middle.y + Math.sin(angle) * SWAY;
      if (this.isFree(world, spotX, spotY)) {
        this.walk(world, spotX, spotY, 0.3);
        return;
      }
    }
  }

  /** Neither a rock nor one of the others there. */
  private isFree(world: World, x: number, y: number): boolean {
    if (!world.grid.walkable(x, y, this.unit.def.radius)) return false;
    return !this.team.senses.champions.some(
      (mate) => mate !== this.unit && hypot(mate.x - x, mate.y - y) < 1.8,
    );
  }

  attack(world: World, target: Unit): void {
    const { unit } = this;
    if (
      world.zones.length > 0 &&
      !inAttackRange(unit, target) &&
      isFencedOff(world, this, target.x, target.y)
    ) {
      this.walk(world, target.x, target.y, 0.4);
      return;
    }
    if (unit.target === target.id && unit.order === 'attack') return;
    this.order(world, { type: 'attack', target: target.id });
  }

  ready(world: World, slot: Slot): boolean {
    const { unit } = this;
    const ability = abilityIn(unit, slot);
    if (!ability || ability.rank === 0 || unit.cast || world.time < this.nextCast) return false;
    if (!canCast(unit) && !ability.def.whileControlled) return false;
    if (ability.def.mobility && !canDash(unit)) return false;
    if (ability.def.whyNot?.(world, unit)) return false;
    return ability.readyAt <= world.time && unit.mana >= atRank(ability.def.mana, ability.rank);
  }

  /** Aims like a human: a bit off, more so over a distance. */
  cast(world: World, slot: Slot, x: number, y: number, target?: Unit): boolean {
    const { unit, rng } = this;
    // A second press of a running ability is not bound to its cooldown.
    if (unit.cast || world.time < this.nextCast) return false;
    // Nobody throws something at a plate that stops it.
    const { targeting, values } = abilityIn(unit, slot)!.def;
    if (targeting.shape === 'line' && values.speed && isScreened(world, this, x, y)) return false;
    const gap = hypot(x - unit.x, y - unit.y);
    const miss = this.skill.aimError * gap;
    const angle = rng.range(0, Math.PI * 2);
    const off = miss * Math.sqrt(rng.next());
    this.nextCast = world.time + BETWEEN_CASTS + rng.next() * this.skill.pause;
    this.order(world, {
      type: 'cast',
      slot,
      x: x + Math.cos(angle) * off,
      y: y + Math.sin(angle) * off,
      target: target?.id,
    });
    return true;
  }

  tools(world: World): Tools {
    return {
      world,
      unit: this.unit,
      finesse: this.skill.combos,
      ready: (slot) => this.ready(world, slot),
      cast: (slot, x, y, target) => this.cast(world, slot, x, y, target),
    };
  }

  moment(world: World, foe: Unit, { friends, foes, chances }: Fight): Moment {
    const { unit, skill } = this;
    const gap = hypot(foe.x - unit.x, foe.y - unit.y) || 0.01;
    return {
      ...this.tools(world),
      foe,
      gap,
      dirX: (foe.x - unit.x) / gap,
      dirY: (foe.y - unit.y) / gap,
      friends,
      foes,
      chances,
      ahead: (seconds) => {
        const speed = foe.moving && !foe.motion ? currentSpeed(foe) * skill.lead : 0;
        return {
          x: foe.x + Math.cos(foe.facing) * speed * seconds,
          y: foe.y + Math.sin(foe.facing) * speed * seconds,
        };
      },
    };
  }

  /** Spends skill points: ultimate first, one rank of everything, then the main ability. */
  learn(world: World): void {
    const { unit, hero, profile } = this;
    if (hero.points <= 0) return;
    const fresh = profile.skills.filter((slot) => abilityIn(unit, slot)?.rank === 0);
    const pick = (['R', ...fresh, ...profile.skills] as const).find((slot) => {
      const ability = abilityIn(unit, slot);
      return ability && canLearn(unit, ability) && rankCap(ability, unit.level) > ability.rank;
    });
    if (pick) this.order(world, { type: 'skill', slot: pick });
  }

  /** Whom the hands may work on until the next thought. */
  hold(world: World, foe: Unit): void {
    if (this.foe !== foe || world.time > this.foeUntil) this.foe = foe;
    this.foeUntil = world.time + 0.25;
  }

  distanceTo(place: { x: number; y: number }): number {
    return hypot(place.x - this.unit.x, place.y - this.unit.y);
  }

  isNear(x: number, y: number, range: number): boolean {
    return hypot(x - this.unit.x, y - this.unit.y) < range;
  }

  /** Remaining health from 0 to 1. */
  get health(): number {
    return this.unit.health / this.unit.stats.health;
  }

  get mana(): number {
    return this.unit.stats.mana > 0 ? this.unit.mana / this.unit.stats.mana : 1;
  }
}
