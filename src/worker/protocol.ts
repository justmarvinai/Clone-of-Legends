/** Messages between the main thread and the simulation worker, and the layout of snapshots. */
import type { Level } from '../bots/skill.ts';
import type { Command, TrainingCommand } from '../sim/core/commands.ts';
import type { Slot } from '../sim/core/constants.ts';
import type { Stats } from '../sim/core/defs.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Role } from '../sim/core/hero.ts';
import type { Loadout } from '../sim/core/items.ts';

export { LEVELS, type Level, levelOf } from '../bots/skill.ts';

/** Switches of the lane section that belong to the host, not to the rules. */
export type HostCommand = TrainingCommand | { type: 'opponent'; on: boolean };

/** Seat of the player in a full match. The other nine are taken by bots. */
export interface Seat extends Loadout {
  team: 0 | 1;
  role: Role;
}

export interface StartOptions {
  seed: number;
  map: string;
  champion: string;
  /** Start level, only without a seat. */
  level: number;
  seat?: Seat;
  /** How well the bots of both sides play. */
  difficulty?: Level;
  /** Tells what the bots think, for the debug view. It shows both sides, so it is not meant for players. */
  minds?: boolean;
  /** Minutes of the match that bots play before the player takes over, for tests and quick looks. */
  minute?: number;
  /** Puts the champion of the player here instead of on the Hearth, for the same purpose. */
  at?: readonly [x: number, y: number];
}

export type ToWorker =
  | ({ type: 'start' } & StartOptions)
  | { type: 'command'; seq: number; command: Command }
  | { type: 'train'; command: HostCommand }
  | { type: 'pause'; on: boolean }
  /** Hands a used snapshot buffer back so that it can be filled again. */
  | { type: 'recycle'; buffer: ArrayBuffer };

export type FromWorker =
  | { type: 'ready'; player: number; team: 0 | 1 }
  /** Everything about the match that changes slowly, a few times per second. */
  | { type: 'match'; view: MatchView }
  | { type: 'minds'; view: MindsView }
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

export const UNIT_STRIDE = 26;
export const PROJECTILE_STRIDE = 7;
export const ZONE_STRIDE = 7;
export const BARRIER_STRIDE = 9;
export const ABILITY_STRIDE = 5;
export const ABILITY_SLOTS: readonly Slot[] = [
  'Q',
  'W',
  'E',
  'R',
  'D',
  'F',
  'L',
  'B',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
];

export const FLAG = {
  alive: 1,
  moving: 2,
  airborne: 4,
  slowed: 8,
  rooted: 16,
  stunned: 32,
  silenced: 64,
  disarmed: 128,
  /** Structure behind another one that still stands: it cannot be hurt. */
  guarded: 256,
  /** Not visible for the other side: in stealth, or a Lantern that has gone dim. */
  hidden: 512,
  /** Stands in brush. */
  brush: 1024,
  /** The running cast is a channel that a step or a blow breaks off. */
  channel: 2048,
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
  /** Signs that abilities have left on it, see `readMark`. */
  marks: number;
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
  'marks',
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

export interface HeroView {
  id: number;
  /** Id of the champion. */
  def: string;
  team: 0 | 1;
  role: Role;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  lastHits: number;
  /** One id per slot, empty without an item. Of enemies: what the team saw last. */
  items: string[];
  talismans: string[];
  oaths: string[];
  alive: boolean;
  /** Time of the return, 0 while alive. */
  respawnAt: number;
  /** Shares from 0 to 1. Of enemies the last thing the team saw. */
  health: number;
  mana: number;
  /** Whether the ultimate is ready. Always false for enemies, nobody can know that. */
  ultimate: boolean;
  /** Last known place and when it was seen. Own champions are always known. */
  x: number;
  y: number;
  seenAt: number;
}

export interface OwnItem {
  id: string;
  count: number;
  /** Gold for selling one piece. */
  value: number;
}

export interface EffectView {
  id: string;
  stacks: number;
  badge: 'good' | 'bad';
  /** End of the effect, 0 when it stays. */
  until: number;
  /** Whole length, for the ring around the badge. */
  length: number;
}

/** What only the player needs to know. */
export interface OwnView {
  gold: number;
  points: number;
  /** Share of the way to the next level. */
  progress: number;
  /** Abilities that can be learned right now. */
  learnable: Slot[];
  items: (OwnItem | null)[];
  lanterns: number;
  /** Time at which the next Lantern is ready, 0 when all are. */
  lanternAt: number;
  shopOpen: boolean;
  canUndo: boolean;
  effects: EffectView[];
  stats: Stats;
  /** Totals for the end screen. */
  earned: number;
  damage: { champions: number; structures: number; monsters: number };
  taken: number;
  healed: number;
  lanternsPlaced: number;
  lanternsBroken: number;
}

export interface StructureView {
  id: number;
  team: 0 | 1;
  /** -1 for structures that belong to no lane. */
  lane: number;
  tier: number;
  x: number;
  y: number;
  alive: boolean;
  guarded: boolean;
  health: number;
  /** Time at which a dark Beacon burns again, 0 otherwise. */
  returnsAt: number;
}

export interface CampView {
  camp: string;
  x: number;
  y: number;
  /** As far as the team knows. */
  up: boolean;
  /** Time of the return when the own team cleared it, 0 when nobody knows. */
  returnsAt: number;
}

export interface GiantView {
  kind: 'siegeback' | 'colossus' | 'eclipse';
  up: boolean;
  x: number;
  y: number;
  health: number;
  nextAt: number;
}

export interface TeamView {
  kills: number;
  towers: number;
  /** Ids of the won Sigils. Twice the same is the stronger form. */
  sigils: string[];
  /** End of the Eclipse blessing, 0 without it. */
  eclipseUntil: number;
}

export interface MatchView {
  time: number;
  winner: -1 | 0 | 1;
  teams: [TeamView, TeamView];
  /** Open choice of the own team. */
  choice: { options: string[]; until: number } | null;
  /** How far the daylight reaches in each lane, from north to south. */
  fronts: [number, number, number];
  /** The player first, then allies, then enemies. */
  heroes: HeroView[];
  own: OwnView;
  structures: StructureView[];
  camps: CampView[];
  giants: GiantView[];
  posts: { x: number; y: number; holder: -1 | 0 | 1; until: number }[];
  surrenderFrom: number;
  /** What the team sees: one bit per cell, rows from south to north. */
  sight: { cols: number; rows: number; bits: Uint8Array<ArrayBuffer> };
}

export interface MindView {
  id: number;
  champion: string;
  role: Role;
  team: 0 | 1;
  alive: boolean;
  x: number;
  y: number;
  /** Where it is walking. */
  toX: number;
  toY: number;
  doing: string;
  retreating: boolean;
  job: string;
  /** The best jobs and how much it liked them, best first. */
  scores: { name: string; score: number }[];
  /** Estimated chance to win the fight around it, null without enemies. */
  chances: number | null;
}

export interface PlanView {
  objective: string;
  options: { name: string; score: number }[];
  /** Danger as this side sees it, 0 to 1, rows from south to north. */
  cols: number;
  rows: number;
  danger: number[];
}

export interface MindsView {
  bots: MindView[];
  plans: [PlanView, PlanView];
}
