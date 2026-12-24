import type { Slot } from '../sim/core/constants.ts';
import { atRank } from '../sim/core/defs.ts';
import { hypot } from '../sim/core/math.ts';
import { abilityIn, type Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { ULTIMATE_LEVELS } from '../sim/systems/levels.ts';
import { canSee } from '../sim/systems/vision.ts';

/** What a team remembers of an enemy champion. */
export interface Memory {
  x: number;
  y: number;
  /** Last time it was seen, and since when it is in view without a break. */
  at: number;
  since: number;
  /** Share of its health at that time. */
  health: number;
  /** Time at which abilities somebody saw should be ready again. */
  ready: Partial<Record<Slot, number>>;
}

/** Seconds after which nobody relies on an old sighting any more. */
const FORGET = 45;
/** How fast somebody unseen can be somewhere else, in units per second. */
const DRIFT = 5.4;

/** Rank an ability should have by now. The real one is the secret of its owner. */
export function likelyRank(unit: Unit, slot: Slot): number {
  const ultimate = ULTIMATE_LEVELS.filter((level) => unit.level >= level).length;
  if (slot === 'R') return ultimate;
  if (slot !== 'Q' && slot !== 'W' && slot !== 'E') return 1;
  const points = unit.level - ultimate;
  return Math.max(points >= 3 ? 1 : slot === 'Q' ? 1 : 0, Math.min(4, Math.round(points / 3)));
}

/**
 * What a team knows. Everything a bot decides goes through here, so nobody acts on things the team
 * cannot see.
 */
export class Senses {
  readonly team: 0 | 1;
  /** Everybody of the other side and every awake or resting monster in view. */
  enemies: Unit[] = [];
  enemyChampions: Unit[] = [];
  /** Those in view who only look like a champion. Whoever falls for it goes for them, see `judge`. */
  doubles: Unit[] = [];
  allies: Unit[] = [];
  champions: Unit[] = [];
  /** All champions of the other side, seen or not. Who plays is announced before the match. */
  readonly rivals: Unit[];
  readonly memory = new Map<number, Memory>();
  /** When a camp is expected to be full again. Learned from what the team saw itself. */
  readonly campAt: number[] = [];
  /** Next time somebody of the team may answer a ping. */
  answerAt = 0;

  constructor(world: World, team: 0 | 1) {
    this.team = team;
    const from = world.match?.rules.campsFrom ?? 0;
    for (const _ of world.match?.camps ?? []) this.campAt.push(from);
    this.rivals = world.heroes.filter((unit) => unit.team !== team && unit.team !== 2);
    for (const rival of this.rivals) this.memory.set(rival.id, this.fresh(world, rival));
  }

  /** Whoever returns to the field starts at home. */
  private fresh(world: World, { team }: Unit): Memory {
    const home = world.map.match?.hearths[team as 0 | 1] ?? { x: 0, y: 0 };
    return { x: home.x, y: home.y, at: world.time, since: Infinity, health: 1, ready: {} };
  }

  look(world: World): void {
    this.enemies.length = 0;
    this.enemyChampions.length = 0;
    this.doubles.length = 0;
    this.allies.length = 0;
    this.champions.length = 0;
    for (const unit of world.units) {
      if (!unit.alive) continue;
      if (unit.team === this.team) {
        this.allies.push(unit);
        if (unit.def.kind === 'champion' && !unit.def.decoy) this.champions.push(unit);
        continue;
      }
      if (!canSee(world, this.team, unit)) continue;
      this.enemies.push(unit);
      if (unit.def.kind !== 'champion') continue;
      if (unit.def.decoy) {
        this.doubles.push(unit);
        continue;
      }
      this.enemyChampions.push(unit);
      const known = this.memory.get(unit.id) ?? this.fresh(world, unit);
      if (world.time - known.at > 0.6 || known.since === Infinity) known.since = world.time;
      Object.assign(known, {
        x: unit.x,
        y: unit.y,
        at: world.time,
        health: unit.health / unit.stats.health,
      });
      this.memory.set(unit.id, known);
    }
    this.watchCamps(world);
  }

  /** Learns from what somebody of the team saw or what is announced to everybody. */
  hear(world: World): void {
    for (const event of world.events) {
      if (event.type === 'castRelease') {
        const caster = world.unit(event.unit);
        if (!caster?.hero || caster.team === this.team || !canSee(world, this.team, caster)) continue;
        const ability = abilityIn(caster, event.slot);
        const known = this.memory.get(caster.id);
        if (!ability || !known) continue;
        const seconds = atRank(ability.def.cooldown, likelyRank(caster, event.slot));
        known.ready[event.slot] = world.time + (seconds * 100) / (100 + caster.stats.haste);
      } else if (event.type === 'spawn') {
        const unit = world.unit(event.unit);
        const known = unit && this.memory.get(unit.id);
        if (known) Object.assign(known, this.fresh(world, unit), { ready: known.ready });
      }
    }
  }

  private watchCamps(world: World): void {
    world.match?.camps.forEach(({ spot }, i) => {
      if (!world.sight?.sees(this.team, spot.x, spot.y)) return;
      const { respawn } = world.match!.rules.camps[spot.camp];
      const full = this.enemies.some(
        ({ def, x, y }) => def.kind === 'monster' && hypot(x - spot.x, y - spot.y) < 10,
      );
      if (full) this.campAt[i] = Math.min(this.campAt[i], world.time);
      // An empty place that was thought to be full has been cleared at some point: count from now.
      else if (this.campAt[i] <= world.time) this.campAt[i] = world.time + respawn;
    });
  }

  sees(unit: Unit): boolean {
    return this.enemyChampions.includes(unit);
  }

  championsNear(x: number, y: number, range: number): Unit[] {
    return this.enemyChampions.filter((unit) => hypot(unit.x - x, unit.y - y) <= range);
  }

  alliesNear(x: number, y: number, range: number): Unit[] {
    return this.champions.filter((unit) => hypot(unit.x - x, unit.y - y) <= range);
  }

  /** Enemy champions who were near a place not long ago, seen or not. */
  rumoured(world: World, x: number, y: number, range: number, seconds: number): number {
    let count = 0;
    for (const [id, memory] of this.memory) {
      if (world.time - memory.at > seconds || !world.unit(id)?.alive) continue;
      const drift = Math.min(12, (world.time - memory.at) * 3);
      if (hypot(memory.x - x, memory.y - y) <= range + drift) count++;
    }
    return count;
  }

  /**
   * How likely an enemy champion is within reach of a place, 0 to 1. In view it is certain. Unseen, the
   * circle in which it can be grows, and the chance to meet it at one place shrinks.
   */
  presence(world: World, rival: Unit, x: number, y: number, reach: number): number {
    const memory = this.memory.get(rival.id);
    if (!memory || !rival.alive) return 0;
    const unseen = world.time - memory.at;
    const gap = hypot(memory.x - x, memory.y - y);
    if (unseen < 0.6) return gap <= reach ? 1 : 0;
    if (unseen > FORGET) return 0.05;
    const travel = unseen * DRIFT;
    if (gap > reach + travel) return 0;
    const area = (reach / Math.max(reach, travel)) ** 2;
    return Math.max(0.05, Math.min(1, area));
  }

  /** Enemy champions alive whom nobody has seen for so many seconds. */
  missing(world: World, seconds: number): Unit[] {
    return this.rivals.filter(
      (rival) => rival.alive && world.time - (this.memory.get(rival.id)?.at ?? 0) > seconds,
    );
  }
}
