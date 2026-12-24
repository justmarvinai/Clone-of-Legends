import type { Role } from '../sim/core/hero.ts';
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { type Fighter, fighterOf, sturdiness } from './estimate.ts';
import { Influence } from './influence.ts';
import { type LaneLine, lanesOf } from './lanes.ts';
import type { Request } from './pings.ts';
import { profileOf } from './profiles/index.ts';
import { Senses } from './senses.ts';
import { Threats } from './threats.ts';

export type Objective =
  | { kind: 'none' }
  /** Everybody goes down one lane. */
  | { kind: 'push'; lane: number }
  | { kind: 'defend'; x: number; y: number; lane: number }
  /** A giant: Siegeback, the Colossus or the Eclipse. */
  | { kind: 'giant'; unit: number; x: number; y: number }
  /** Be there before a giant arrives. */
  | { kind: 'gather'; x: number; y: number; at: number };

/** High Road in the north, Sundial Way, Low Road in the south. The same for both sides. */
const LANE_OF: Record<Role, number> = { high: 0, wild: -1, mid: 1, low: 2, support: 2 };
/** Seconds for which a call counts, and how far it carries. */
const CALL = { go: 3.2, back: 1.8, range: 13 };
/** Champions who should not have an enemy next to them. */
const TENDER = ['marksman', 'mage', 'enchanter'];

/** Five bots, or four and a player: shared eyes, shared plans. */
export class Team {
  readonly senses: Senses;
  readonly threats: Threats;
  readonly influence: Influence;
  readonly lanes: LaneLine[];
  readonly bots: Bot[] = [];
  /** Players on this side. */
  readonly humans: Unit[] = [];
  objective: Objective = { kind: 'none' };
  /** How much the captain wants it, on the scale of the jobs. */
  urgency = 0;
  /** Who goes there. */
  readonly party = new Set<Bot>();
  keepUntil = 0;
  /** Lane that somebody has to look after while the others group. */
  sideLane = -1;
  sideBot: Bot | null = null;
  /** Whom everybody hits, 0 for nobody. */
  focus = 0;
  /** What somebody has shouted a moment ago: all together now, or everybody back. */
  readonly call = { go: false, x: 0, y: 0, until: 0 };
  /** Wishes of the player, from pings. */
  readonly requests: Request[] = [];
  /** What the captain thought about, for the debug view. */
  options: { name: string; score: number }[] = [];
  private readonly fighters = new Map<number, Fighter>();

  constructor(world: World, team: 0 | 1) {
    this.senses = new Senses(world, team);
    this.threats = new Threats(this.senses);
    this.influence = new Influence(world);
    this.lanes = lanesOf(world, team);
  }

  laneOf(role: Role): number {
    return LANE_OF[role];
  }

  look(world: World): void {
    this.senses.look(world);
    this.fighters.clear();
    this.focus = this.pickFocus();
  }

  set(objective: Objective, party: readonly Bot[], until: number, urgency: number): void {
    this.objective = objective;
    this.keepUntil = until;
    this.urgency = urgency;
    this.party.clear();
    for (const bot of party) this.party.add(bot);
  }

  /** A champion of either side as it counts in a fight. Worked out once per look. */
  fighter(world: World, unit: Unit): Fighter {
    let fighter = this.fighters.get(unit.id);
    if (!fighter) {
      const own = unit.team === this.senses.team;
      const memory = this.countsCooldowns ? this.senses.memory.get(unit.id) : undefined;
      fighter = fighterOf(world.time, unit, own, memory);
      this.fighters.set(unit.id, fighter);
    }
    return fighter;
  }

  private get countsCooldowns(): boolean {
    return this.bots.some(({ skill }) => skill.countsCooldowns);
  }

  shout(world: World, go: boolean, { x, y }: { x: number; y: number }): void {
    const { call } = this;
    // The first one decides. Two opinions at the same time would be worse than a wrong one.
    if (world.time < call.until) return;
    Object.assign(call, { go, x, y, until: world.time + (go ? CALL.go : CALL.back) });
  }

  /** What the others have agreed on around a place: 1 go, -1 back, 0 nothing. */
  heard(world: World, x: number, y: number): number {
    const { call } = this;
    if (world.time >= call.until || hypot(call.x - x, call.y - y) > CALL.range) return 0;
    return call.go ? 1 : -1;
  }

  /** The plan is to bring down the Daywell in this very push. */
  finishing = false;

  /** Most of the other side has fallen, and the way is open. */
  isEnding(): boolean {
    return this.objective.kind === 'push' && this.senses.rivals.filter(({ alive }) => !alive).length >= 3;
  }

  isLeaving(unit: Unit): boolean {
    return this.bots.some((bot) => bot.unit === unit && bot.retreating);
  }

  /** An enemy who stands next to somebody with a short life. */
  isPressed(foe: Unit): boolean {
    return this.senses.champions.some(
      ({ def, x, y }) => TENDER.includes(profileOf(def.id).kind) && hypot(x - foe.x, y - foe.y) < 5,
    );
  }

  /** The enemy that most friends reach and that falls soonest. */
  private pickFocus(): number {
    let best = 0;
    let bestScore = Infinity;
    for (const foe of this.senses.enemyChampions) {
      const near = this.senses.alliesNear(foe.x, foe.y, 10).length;
      if (near < 2) continue;
      const score = sturdiness(foe) / near ** 1.4;
      if (score >= bestScore) continue;
      best = foe.id;
      bestScore = score;
    }
    return best;
  }

  /** The player is about to finish somebody off: no abilities that would take it away. */
  leavesTo(world: World, bot: Bot, foe: Unit): boolean {
    if (foe.health > foe.stats.health * 0.16 || foe.id === bot.unit.target) return false;
    return this.humans.some((human) => {
      if (!human.alive || world.time - human.lastFoughtAt > 1.5) return false;
      const gap = hypot(human.x - foe.x, human.y - foe.y);
      return gap < human.stats.range + 2.5;
    });
  }

  closest(bots: readonly Bot[], x: number, y: number, count: number): Bot[] {
    return bots
      .filter((bot) => !bot.retreating)
      .sort((a, b) => a.distanceTo({ x, y }) - b.distanceTo({ x, y }))
      .slice(0, count);
  }
}
