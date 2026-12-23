/** Messages between the main thread and the simulation worker, and the layout of snapshots. */
import type { Command, TrainingCommand } from '../sim/core/commands.ts';
import type { Slot } from '../sim/core/constants.ts';
import type { SimEvent } from '../sim/core/events.ts';

/** Switches of the lane section that belong to the host, not to the rules. */
export type HostCommand = TrainingCommand | { type: 'opponent'; on: boolean };

export type ToWorker =
  | { type: 'start'; seed: number; map: string; champion: string; level: number }
  | { type: 'command'; seq: number; command: Command }
  | { type: 'train'; command: HostCommand }
  | { type: 'pause'; on: boolean }
  /** Hands a used snapshot buffer back so that it can be filled again. */
  | { type: 'recycle'; buffer: ArrayBuffer };

export type FromWorker =
  | { type: 'ready'; player: number }
  | {
      type: 'snapshot';
      tick: number;
      /** Highest command number that has taken effect. */
      ack: number;
      buffer: ArrayBuffer;
      units: number;
      projectiles: number;
      zones: number;
      barriers: number;
      events: SimEvent[];
      /** Full table of visual names, sent whenever it grows. */
      visuals?: string[];
      /** Milliseconds spent in the last tick. */
      cost: number;
    };

export const UNIT_STRIDE = 25;
export const PROJECTILE_STRIDE = 7;
export const ZONE_STRIDE = 7;
export const BARRIER_STRIDE = 9;
export const ABILITY_STRIDE = 5;
export const ABILITY_SLOTS: readonly Slot[] = ['Q', 'W', 'E', 'R', 'D', 'F'];

export const FLAG = {
  alive: 1,
  moving: 2,
  airborne: 4,
  slowed: 8,
  rooted: 16,
  stunned: 32,
  silenced: 64,
  disarmed: 128,
} as const;

export const ACTION = { none: 0, attack: 1, cast: 2 } as const;

export interface UnitView {
  id: number;
  def: number;
  team: number;
  x: number;
  y: number;
  facing: number;
  lift: number;
  health: number;
  maxHealth: number;
  mana: number;
  maxMana: number;
  shield: number;
  level: number;
  flags: number;
  action: number;
  /** Progress of the running wind-up, 0 to 1. */
  progress: number;
  castSlot: number;
  target: number;
  range: number;
  moveSpeed: number;
  attackInterval: number;
  /** 0 to 1, shown next to the health bar when the champion has something to show. */
  resource: number;
  goalX: number;
  goalY: number;
  /** What a champion is doing besides walking and casting, see `Unit.stance`. */
  stance: number;
}

/** Field order inside the typed array. */
export const UNIT_FIELDS: readonly (keyof UnitView)[] = [
  'id',
  'def',
  'team',
  'x',
  'y',
  'facing',
  'lift',
  'health',
  'maxHealth',
  'mana',
  'maxMana',
  'shield',
  'level',
  'flags',
  'action',
  'progress',
  'castSlot',
  'target',
  'range',
  'moveSpeed',
  'attackInterval',
  'resource',
  'goalX',
  'goalY',
  'stance',
];

export interface AbilityView {
  slot: Slot;
  rank: number;
  remaining: number;
  duration: number;
  mana: number;
  usable: boolean;
}

export function snapshotLength(units: number, projectiles: number, zones: number, barriers: number): number {
  return (
    ABILITY_SLOTS.length * ABILITY_STRIDE +
    units * UNIT_STRIDE +
    projectiles * PROJECTILE_STRIDE +
    zones * ZONE_STRIDE +
    barriers * BARRIER_STRIDE
  );
}
