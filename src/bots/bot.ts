import type { Command } from '../sim/core/commands.ts';
import type { Slot } from '../sim/core/constants.ts';
import { atRank } from '../sim/core/defs.ts';
import type { Hero } from '../sim/core/hero.ts';
import type { Rng } from '../sim/core/rng.ts';
import { abilityIn, type Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { canLearn, rankCap } from '../sim/systems/levels.ts';
import { canCast } from '../sim/systems/status.ts';
import { profileOf } from './profiles/index.ts';
import type { Moment, Profile } from './profiles/profile.ts';
import type { Skill } from './skill.ts';
import type { Team } from './team.ts';

/** Seconds between two abilities of one bot. */
const BETWEEN_CASTS = 0.35;

/** One champion played by the computer. It acts through commands and knows what its team knows. */
export class Bot {
  readonly unit: Unit;
  readonly hero: Hero;
  readonly profile: Profile;
  readonly skill: Skill;
  readonly team: Team;
  readonly rng: Rng;
  /** What it is doing right now, for the log and the debug view. */
  doing = 'start';
  retreating = false;
  /** Lane it belongs to, -1 for the hunter in the wild. */
  readonly lane: number;
  /** Changes from time to time: now careful, now bold. Added to the estimate of every fight. */
  mood = 0;
  private moodUntil = 0;
  private nextCast = 0;
  /** Gold in hand at the last look into the shop. Only fresh gold is worth another way home. */
  purse = 0;
  private kills = 0;
  private proudUntil = 0;

  constructor(unit: Unit, team: Team, skill: Skill, rng: Rng) {
    this.unit = unit;
    this.hero = unit.hero!;
    this.profile = profileOf(unit.def.id);
    this.skill = skill;
    this.team = team;
    this.rng = rng;
    this.lane = team.laneOf(this.hero.role);
  }

  /** Nobody plays the same way for a whole match. */
  feel(world: World): void {
    if (world.time < this.moodUntil) return;
    this.moodUntil = world.time + this.rng.range(12, 40);
    this.mood = this.rng.range(-0.07, 0.11);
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
    if (Math.hypot(unit.x - x, unit.y - y) < slack) {
      // Also ends the fighting that goes on by itself after a target has fallen.
      if (unit.order !== 'idle' && !unit.moving) this.order(world, { type: 'stop' });
      return;
    }
    if (unit.order === 'move' && Math.hypot(unit.orderX - x, unit.orderY - y) < slack) return;
    this.order(world, { type: 'move', x, y });
  }

  attack(world: World, target: Unit): void {
    const { unit } = this;
    if (unit.target === target.id && unit.order === 'attack') return;
    this.order(world, { type: 'attack', target: target.id });
  }

  ready(world: World, slot: Slot): boolean {
    const { unit } = this;
    const ability = abilityIn(unit, slot);
    if (!ability || ability.rank === 0 || unit.cast || world.time < this.nextCast) return false;
    if (!canCast(unit) && !ability.def.whileControlled) return false;
    return ability.readyAt <= world.time && unit.mana >= atRank(ability.def.mana, ability.rank);
  }

  /** Aims like a human: a bit off, more so over a distance. */
  cast(world: World, slot: Slot, x: number, y: number, target?: Unit): boolean {
    const { unit, rng } = this;
    // A second press of a running ability is not bound to its cooldown.
    if (unit.cast || world.time < this.nextCast) return false;
    const gap = Math.hypot(x - unit.x, y - unit.y);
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

  moment(world: World, foe: Unit, friends: readonly Unit[], foes: readonly Unit[], chances: number): Moment {
    const { unit } = this;
    const gap = Math.hypot(foe.x - unit.x, foe.y - unit.y) || 0.01;
    return {
      world,
      unit,
      foe,
      gap,
      dirX: (foe.x - unit.x) / gap,
      dirY: (foe.y - unit.y) / gap,
      friends,
      foes,
      chances,
      ready: (slot) => this.ready(world, slot),
      cast: (slot, x, y, target) => this.cast(world, slot, x, y, target),
      ahead: (seconds) => {
        const speed = foe.moving && !foe.motion ? foe.stats.moveSpeed * this.skill.lead : 0;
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
    const order: Slot[] = ['R', ...profile.skills];
    const fresh = unit.level <= 3 ? order.find((slot) => abilityIn(unit, slot)?.rank === 0) : undefined;
    const pick = [...(fresh ? [fresh] : []), ...order].find((slot) => {
      const ability = abilityIn(unit, slot);
      return ability && canLearn(unit, ability) && rankCap(ability, unit.level) > ability.rank;
    });
    if (pick) this.order(world, { type: 'skill', slot: pick });
  }

  /** Remaining health from 0 to 1. */
  get health(): number {
    return this.unit.health / this.unit.stats.health;
  }

  get mana(): number {
    return this.unit.stats.mana > 0 ? this.unit.mana / this.unit.stats.mana : 1;
  }
}
