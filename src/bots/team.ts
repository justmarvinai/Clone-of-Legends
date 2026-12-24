import type { Role } from '../sim/core/hero.ts';
import { TIER } from '../sim/core/mapdef.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { type LaneLine, lanesOf } from './lanes.ts';
import { Senses } from './senses.ts';
import { chances } from './strength.ts';

export type Objective =
  | { kind: 'none' }
  /** Everybody goes down one lane. */
  | { kind: 'push'; lane: number }
  | { kind: 'defend'; x: number; y: number; lane: number }
  /** A giant: Siegeback, the Colossus or the Eclipse. */
  | { kind: 'giant'; unit: number; x: number; y: number };

/** From here on teams walk together. */
const GROUP_FROM = 840;
/** High Road in the north, Sundial Way, Low Road in the south. The same for both sides. */
const LANE_OF: Record<Role, number> = { high: 0, wild: -1, mid: 1, low: 2, support: 2 };

/** Five bots, or four and a player: shared eyes and a captain who picks the next goal. */
export class Team {
  readonly senses: Senses;
  readonly lanes: LaneLine[];
  readonly bots: Bot[] = [];
  objective: Objective = { kind: 'none' };
  /** Who goes there. */
  readonly party = new Set<Bot>();
  /** Lane that somebody has to look after while the others group. */
  sideLane = -1;
  sideBot: Bot | null = null;
  private keepUntil = 0;

  constructor(world: World, team: 0 | 1) {
    this.senses = new Senses(world, team);
    this.lanes = lanesOf(world, team);
  }

  laneOf(role: Role): number {
    return LANE_OF[role];
  }

  /** Once per second: what matters most right now? */
  plan(world: World): void {
    const { senses, bots } = this;
    const alive = bots.filter(({ unit }) => unit.alive && !unit.cast?.ability.def.channel);
    const defence = this.findDefence(world);
    if (defence) {
      this.set(
        defence,
        this.closest(alive, defence.x, defence.y, world.time > GROUP_FROM ? 5 : 3),
        world.time + 3,
      );
      return;
    }
    if (this.objective.kind === 'giant') {
      const target = world.unit(this.objective.unit);
      if (target?.alive && world.time < this.keepUntil) return;
    } else if (world.time < this.keepUntil && this.objective.kind !== 'defend') return;

    const missing = world.heroes.filter(({ team, alive: up }) => team !== senses.team && !up).length;
    const ready = alive.filter((bot) => !bot.retreating && bot.health > 0.5);
    // The way into the base is open and hardly anybody is home: now or never.
    const open = this.openLane(world);
    if (open >= 0 && missing >= 2 && ready.length > 5 - missing) {
      this.sideBot = null;
      this.set({ kind: 'push', lane: open }, ready, world.time + 20);
      return;
    }
    const giant = this.findGiant(world, alive);
    if (giant) {
      this.set(
        giant,
        this.closest(alive, giant.x, giant.y, world.time > GROUP_FROM ? 5 : 3),
        world.time + 40,
      );
      return;
    }
    if ((world.time > GROUP_FROM && ready.length >= 3) || (missing >= 2 && ready.length >= 3)) {
      const lane = this.pickLane(world);
      this.pickSide(world, lane, ready);
      const group = ready.filter((bot) => bot !== this.sideBot);
      this.set({ kind: 'push', lane }, group, world.time + 25);
      return;
    }
    this.sideBot = null;
    this.set({ kind: 'none' }, [], world.time + 2);
  }

  private set(objective: Objective, party: readonly Bot[], until: number): void {
    this.objective = objective;
    this.keepUntil = until;
    this.party.clear();
    for (const bot of party) this.party.add(bot);
  }

  private closest(bots: readonly Bot[], x: number, y: number, count: number): Bot[] {
    const far = ({ unit }: Bot) => Math.hypot(unit.x - x, unit.y - y);
    return bots
      .filter((bot) => !bot.retreating)
      .sort((a, b) => far(a) - far(b))
      .slice(0, count);
  }

  /** An own building that several enemies are working on. */
  private findDefence(world: World): Extract<Objective, { kind: 'defend' }> | null {
    let best: Unit | null = null;
    for (const unit of world.match!.structures) {
      if (unit.team !== this.senses.team || !unit.alive || world.time - unit.lastDamagedAt > 4) continue;
      const tier = unit.spawn.tier ?? 0;
      const foes = this.senses.championsNear(unit.x, unit.y, 15).length;
      if (foes === 0 && tier < TIER.gate) continue;
      if (foes === 1 && tier < TIER.inner) continue;
      if (!best || tier > (best.spawn.tier ?? 0)) best = unit;
    }
    if (!best) return null;
    return { kind: 'defend', x: best.x, y: best.y, lane: best.spawn.lane ?? -1 };
  }

  private findGiant(world: World, alive: readonly Bot[]): Extract<Objective, { kind: 'giant' }> | null {
    const { match } = world;
    const { senses } = this;
    if (!match) return null;
    const down = world.heroes.filter(({ team, alive: up }) => team !== senses.team && !up).length;
    const list = [
      { unit: match.eclipse.unit, people: 4, need: down >= 2 ? 0.45 : 0.62 },
      { unit: match.colossus.unit, people: 2, need: 0.5 },
      { unit: match.siegeback.unit, people: 2, need: 0.55 },
    ];
    for (const { unit, people, need } of list) {
      // Where they are is announced to everybody.
      if (!unit?.alive) continue;
      const near = alive.filter((bot) => {
        const reach = world.time > GROUP_FROM ? 90 : 55;
        return bot.health > 0.55 && Math.hypot(bot.unit.x - unit.x, bot.unit.y - unit.y) < reach;
      });
      if (near.length < people) continue;
      const party = this.closest(near, unit.x, unit.y, 5).map((bot) => bot.unit);
      const level = party.reduce((sum, { level: own }) => sum + own, 0) / party.length;
      if (level < unit.level * 0.7) continue;
      const foes = senses.championsNear(unit.x, unit.y, 25);
      if (chances(party, foes, 0, foes.length > 0 ? unit.stats.attack : 0) < need) continue;
      return { kind: 'giant', unit: unit.id, x: unit.x, y: unit.y };
    }
    return null;
  }

  /** A lane whose Gate has fallen, -1 without one. The one with a dark Beacon first, then the closest to the bots. */
  private openLane(world: World): number {
    let best = -1;
    let bestScore = Infinity;
    this.lanes.forEach((line, lane) => {
      const left = world.match!.structures.filter(
        ({ team, alive, spawn }) => team !== this.senses.team && alive && spawn.lane === lane,
      );
      if (left.some(({ spawn }) => (spawn.tier ?? 0) < TIER.beacon)) return;
      const { x, y } = line.point(line.length * 0.8);
      const way =
        this.bots.reduce((sum, { unit }) => sum + Math.hypot(unit.x - x, unit.y - y), 0) / this.bots.length;
      const score = left.length * 40 + way;
      if (score >= bestScore) return;
      bestScore = score;
      best = lane;
    });
    return best;
  }

  /** The lane with the least left to break, and where the own wave is furthest. */
  private pickLane(world: World): number {
    let best = 1;
    let bestScore = Infinity;
    this.lanes.forEach((line, lane) => {
      const left = world.match!.structures.filter(
        ({ team, alive, spawn }) => team !== this.senses.team && alive && spawn.lane === lane,
      );
      const wave = Math.max(
        0,
        ...this.senses.allies
          .filter(({ def, memory }) => def.kind === 'minion' && memory.lane === lane)
          .map(({ x, y }) => line.project(x, y).s),
      );
      const score =
        left.length * 40 -
        wave * 0.25 +
        (this.objective.kind === 'push' && this.objective.lane === lane ? -25 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = lane;
      }
    });
    return best;
  }

  /** One of them keeps the most threatened other lane clear. */
  private pickSide(world: World, group: number, ready: readonly Bot[]): void {
    let deepest = Infinity;
    this.sideLane = -1;
    this.sideBot = null;
    this.lanes.forEach((line, lane) => {
      if (lane === group) return;
      for (const { def, x, y } of this.senses.enemies) {
        if (def.kind !== 'minion') continue;
        const { s, gap } = line.project(x, y);
        if (gap < 12 && s < line.length * 0.42 && s < deepest) {
          deepest = s;
          this.sideLane = lane;
        }
      }
    });
    if (this.sideLane < 0 || ready.length < 4 || world.time < GROUP_FROM) return;
    const spot = this.lanes[this.sideLane].point(deepest);
    this.sideBot = this.closest(ready, spot.x, spot.y, 1)[0] ?? null;
  }
}
