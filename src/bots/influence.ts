/**
 * Who rules where. A coarse grid per team, renewed twice a second: strength of the own side, strength of the enemies
 * where they are or may be, and the reach of enemy towers. It answers one question: is it safe there?
 */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { sturdiness, swings } from './estimate.ts';
import type { Senses } from './senses.ts';

const CELL = 10;
/** Distance at which somebody can still take part in what happens at a place. */
const REACH = 15;
const TOWER_REACH = 9.5;
/** Somebody unseen can be this much further away with every second, up to a limit. */
const DRIFT = 5.4;
const MOST = 90;

export class Influence {
  private readonly cols: number;
  private readonly rows: number;
  private readonly left: number;
  private readonly bottom: number;
  private readonly own: Float32Array;
  private readonly foe: Float32Array;
  private readonly towers: Float32Array;

  constructor({ map }: World) {
    this.cols = Math.ceil(map.width / CELL);
    this.rows = Math.ceil(map.height / CELL);
    this.left = -map.width / 2;
    this.bottom = -map.height / 2;
    const size = this.cols * this.rows;
    this.own = new Float32Array(size);
    this.foe = new Float32Array(size);
    this.towers = new Float32Array(size);
  }

  update(world: World, senses: Senses): void {
    this.own.fill(0);
    this.foe.fill(0);
    this.towers.fill(0);
    for (const ally of senses.champions) {
      const strength = strengthOf(ally);
      this.spread(this.own, ally.x, ally.y, REACH * 2, (gap) => strength * near(gap));
    }
    for (const rival of senses.rivals) {
      const memory = senses.memory.get(rival.id);
      if (!rival.alive || !memory) continue;
      const body = rival.stats.health * memory.health * (1 + (rival.stats.armor + rival.stats.resist) / 200);
      const strength = Math.sqrt(body * (swings(rival) + 12 * rival.level));
      const unseen = world.time - memory.at;
      // Whoever has not been seen for long could be anywhere, but nowhere for sure.
      const reach = REACH + Math.min(MOST, unseen < 0.6 ? 0 : unseen * DRIFT);
      const chance = Math.max(0.05, (REACH / reach) ** 2);
      this.spread(this.foe, memory.x, memory.y, reach, () => strength * chance);
    }
    for (const { alive, team, def, x, y } of world.match?.structures ?? []) {
      if (!alive || team === senses.team || !def.attack) continue;
      this.spread(this.towers, x, y, TOWER_REACH + CELL / 2, () => 1);
    }
  }

  /** Adds something to all cells within a circle. */
  private spread(
    field: Float32Array,
    x: number,
    y: number,
    radius: number,
    value: (gap: number) => number,
  ): void {
    const { cols, rows, left, bottom } = this;
    const last = Math.min(cols - 1, Math.floor((x + radius - left) / CELL));
    const top = Math.min(rows - 1, Math.floor((y + radius - bottom) / CELL));
    for (let row = Math.max(0, Math.floor((y - radius - bottom) / CELL)); row <= top; row++) {
      const dy = bottom + (row + 0.5) * CELL - y;
      for (let col = Math.max(0, Math.floor((x - radius - left) / CELL)); col <= last; col++) {
        const dx = left + (col + 0.5) * CELL - x;
        const gap = Math.sqrt(dx * dx + dy * dy);
        if (gap <= radius) field[row * cols + col] += value(gap);
      }
    }
  }

  private at(field: Float32Array, x: number, y: number): number {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.left) / CELL)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor((y - this.bottom) / CELL)));
    return field[row * this.cols + col];
  }

  /** Share of the strength at a place that belongs to the enemy, 0 to 1. Towers count as a strong champion. */
  danger(x: number, y: number): number {
    const foe = this.at(this.foe, x, y) + this.at(this.towers, x, y) * 250;
    const own = this.at(this.own, x, y);
    return foe <= 0 ? 0 : foe / (foe + own + 1);
  }

  /** The same for somebody who thinks about going there, and would then be part of the own side. */
  risk(x: number, y: number, unit: Unit): number {
    const foe = this.at(this.foe, x, y) + this.at(this.towers, x, y) * 250;
    const own = this.at(this.own, x, y) + strengthOf(unit) * (1 - near(hypot(unit.x - x, unit.y - y)));
    return foe / (foe + own + 1);
  }

  /** Strength of enemies who are or may be around. */
  enemies(x: number, y: number): number {
    return this.at(this.foe, x, y);
  }

  friends(x: number, y: number): number {
    return this.at(this.own, x, y);
  }
}

const near = (gap: number) => (gap <= REACH ? 1 : Math.max(0, 1 - (gap - REACH) / REACH));
const strengthOf = (unit: Unit) => Math.sqrt(sturdiness(unit) * (swings(unit) + 12 * unit.level));
