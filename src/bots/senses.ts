import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { canSee } from '../sim/systems/vision.ts';

export interface Memory {
  x: number;
  y: number;
  /** Last time it was seen, and since when it is in view without a break. */
  at: number;
  since: number;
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
  allies: Unit[] = [];
  readonly memory = new Map<number, Memory>();
  /** When a camp is expected to be full again. Learned from what the team saw itself. */
  readonly campAt: number[] = [];

  constructor(world: World, team: 0 | 1) {
    this.team = team;
    const from = world.match?.rules.campsFrom ?? 0;
    for (const _ of world.match?.camps ?? []) this.campAt.push(from);
  }

  look(world: World): void {
    this.enemies.length = 0;
    this.enemyChampions.length = 0;
    this.allies.length = 0;
    for (const unit of world.units) {
      if (!unit.alive) continue;
      if (unit.team === this.team) {
        this.allies.push(unit);
        continue;
      }
      if (!canSee(world, this.team, unit)) continue;
      this.enemies.push(unit);
      if (unit.def.kind !== 'champion') continue;
      this.enemyChampions.push(unit);
      const known = this.memory.get(unit.id);
      const fresh = known !== undefined && world.time - known.at < 0.6;
      const since = fresh ? known.since : world.time;
      this.memory.set(unit.id, { x: unit.x, y: unit.y, at: world.time, since });
    }
    this.watchCamps(world);
  }

  private watchCamps(world: World): void {
    world.match?.camps.forEach(({ spot }, i) => {
      if (!world.sight?.sees(this.team, spot.x, spot.y)) return;
      const { respawn } = world.match!.rules.camps[spot.camp];
      const full = this.enemies.some(
        ({ def, x, y }) => def.kind === 'monster' && Math.hypot(x - spot.x, y - spot.y) < 10,
      );
      if (full) this.campAt[i] = Math.min(this.campAt[i], world.time);
      // An empty place that was thought to be full has been cleared at some point: count from now.
      else if (this.campAt[i] <= world.time) this.campAt[i] = world.time + respawn;
    });
  }

  championsNear(x: number, y: number, range: number): Unit[] {
    return this.enemyChampions.filter((unit) => Math.hypot(unit.x - x, unit.y - y) <= range);
  }

  alliesNear(x: number, y: number, range: number): Unit[] {
    return this.allies.filter(
      (unit) => unit.def.kind === 'champion' && Math.hypot(unit.x - x, unit.y - y) <= range,
    );
  }

  /** Enemy champions who were near a place not long ago, seen or not. */
  rumoured(world: World, x: number, y: number, range: number, seconds: number): number {
    let count = 0;
    for (const [id, memory] of this.memory) {
      if (world.time - memory.at > seconds || !world.unit(id)?.alive) continue;
      const drift = Math.min(12, (world.time - memory.at) * 3);
      if (Math.hypot(memory.x - x, memory.y - y) <= range + drift) count++;
    }
    return count;
  }
}
