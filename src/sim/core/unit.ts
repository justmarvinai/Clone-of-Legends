import type { Motion } from '../systems/motion.ts';
import type { Status } from '../systems/status.ts';
import type { Command } from './commands.ts';
import { SIGHT, type Slot, type TeamId } from './constants.ts';
import {
  type AbilityDef,
  emptyStats,
  type StatMod,
  type StatName,
  type Stats,
  type UnitDef,
} from './defs.ts';
import type { Effect } from './effects.ts';
import type { Hero } from './hero.ts';
import type { MapSpawn } from './mapdef.ts';

export type OrderKind = 'idle' | 'move' | 'attack' | 'attackMove' | 'hold';

export interface AbilityState {
  slot: Slot;
  def: AbilityDef;
  rank: number;
  readyAt: number;
  /** Length of the running cooldown, for the interface. */
  duration: number;
}

export interface ActiveCast {
  ability: AbilityState;
  startedAt: number;
  releaseAt: number;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  /** Only for abilities that are aimed at one unit. */
  target: Unit | null;
}

export interface Shield {
  amount: number;
  until: number;
}

export interface Unit {
  id: number;
  def: UnitDef;
  defIndex: number;
  team: TeamId;
  spawn: MapSpawn;
  x: number;
  y: number;
  /** Radians, 0 looks along +x, counter-clockwise. */
  facing: number;
  /** Height above the ground during leaps and knock-ups. */
  lift: number;
  alive: boolean;
  respawnAt: number;
  level: number;
  health: number;
  mana: number;
  shields: Shield[];

  stats: Stats;
  mods: Map<string, StatMod>;
  statsDirty: boolean;
  /** Passive, items, Oaths, buffs: everything that listens to what happens to the unit. */
  effects: Effect[];
  /** Champions only. */
  hero: Hero | null;
  /** Index of the unit that the other side takes it for, -1 when it hides nothing. */
  guise: number;
  /** The champion who put this unit into the world, 0 for none. */
  owner: number;
  bornAt: number;
  /** Leaves the world by itself at this time. */
  expiresAt: number;

  order: OrderKind;
  orderX: number;
  orderY: number;
  /** Attack target of the current order, 0 for none. */
  target: number;
  /** Last order given while a cast was running. */
  buffered: Command | null;
  /** Cast waiting for the running cast or a nearly finished cooldown. */
  queuedCast: { slot: Slot; x: number; y: number; target: number; until: number } | null;
  /** Attack-moving only looks for champions. */
  championsOnly: boolean;

  /** True while the current order wants the unit to walk along its path. */
  walking: boolean;
  goalX: number;
  goalY: number;
  path: number[];
  pathStep: number;
  repathAt: number;
  /** True when the unit really moved by itself this tick. */
  moving: boolean;
  /** Seconds without progress toward the goal. */
  stuckTime: number;
  /** Side on which the unit last walked around somebody: -1, 0 or 1. */
  avoidSide: number;
  avoidUntil: number;
  /** Seconds without a single step although it wants to walk. New orders do not start this over. */
  blockedTime: number;
  /** Until then others are no obstacle. */
  squeezeUntil: number;
  /** Where the unit was when it last got ahead, and when that was. */
  aheadX: number;
  aheadY: number;
  aheadAt: number;
  stillTime: number;

  attackReadyAt: number;
  /** Zero when no attack is winding up. */
  attackHitsAt: number;
  attackStartedAt: number;
  attackCount: number;
  /** Attacks since the last critical hit, for bad-luck protection. */
  critMisses: number;

  cast: ActiveCast | null;
  abilities: AbilityState[];
  motion: Motion | null;
  statuses: Status[];
  lastDamagedAt: number;
  lastDamagedBy: number;
  /** Last time it fought: dealt or took damage. */
  lastFoughtAt: number;
  /** Last time it dashed or blinked by itself. */
  lastDashAt: number;
  /** Attacks do not make it stop: it fires at whoever is in reach while it walks. */
  strafing: boolean;
  /** The unit keeps looking in one direction while it walks. */
  facingLocked: boolean;
  /** What a champion is doing besides walking and casting. The meaning belongs to the champion, 0 is nothing. */
  stance: number;
  /** Signs of abilities on this unit, see `marks.ts`. */
  marks: number;
  /** Per team: whether it sees this unit. Only kept up to date on maps with fog. */
  seen: [boolean, boolean, boolean];
  /** Number of the brush patch it stands in, 0 for none. */
  brush: number;
  stealthUntil: number;
  revealedUntil: [number, number];
  /** Nobody can hurt it at the moment, for example a tower behind another one. */
  guarded: boolean;
  /** Named numbers for passives and scripted units. */
  memory: Record<string, number>;
}

const STAT_NAMES = Object.keys(emptyStats()) as StatName[];

export function createUnit(id: number, def: UnitDef, defIndex: number, spawn: MapSpawn): Unit {
  const abilities: AbilityState[] = [];
  for (const [slot, ability] of Object.entries(def.abilities)) {
    abilities.push({ slot: slot as Slot, def: ability, rank: 0, readyAt: 0, duration: 0 });
  }
  const unit: Unit = {
    id,
    def,
    defIndex,
    team: spawn.team,
    spawn,
    x: spawn.x,
    y: spawn.y,
    facing: spawn.facing ?? 0,
    lift: 0,
    alive: true,
    respawnAt: 0,
    level: 1,
    health: 0,
    mana: 0,
    shields: [],
    stats: emptyStats(),
    mods: new Map(),
    statsDirty: true,
    effects: [],
    hero: null,
    guise: -1,
    owner: 0,
    bornAt: 0,
    expiresAt: Infinity,
    order: 'idle',
    orderX: spawn.x,
    orderY: spawn.y,
    target: 0,
    buffered: null,
    queuedCast: null,
    championsOnly: false,
    walking: false,
    goalX: spawn.x,
    goalY: spawn.y,
    path: [],
    pathStep: 0,
    repathAt: 0,
    moving: false,
    stuckTime: 0,
    avoidSide: 0,
    avoidUntil: 0,
    blockedTime: 0,
    squeezeUntil: 0,
    aheadX: 0,
    aheadY: 0,
    aheadAt: 0,
    stillTime: 0,
    attackReadyAt: 0,
    attackHitsAt: 0,
    attackStartedAt: 0,
    attackCount: 0,
    critMisses: 0,
    cast: null,
    abilities,
    motion: null,
    statuses: [],
    lastDamagedAt: -1e9,
    lastDamagedBy: 0,
    lastFoughtAt: -1e9,
    lastDashAt: -1e9,
    strafing: false,
    facingLocked: false,
    stance: 0,
    marks: 0,
    seen: [true, true, true],
    brush: 0,
    stealthUntil: 0,
    revealedUntil: [0, 0],
    guarded: false,
    memory: {},
  };
  refreshStats(unit);
  unit.health = unit.stats.health;
  unit.mana = unit.stats.mana;
  return unit;
}

/** Recomputes the stats after a level or modifier change. Keeps the missing health and mana. */
export function refreshStats(unit: Unit): void {
  if (!unit.statsDirty) return;
  unit.statsDirty = false;
  const { base, growth } = unit.def;
  const eyes = unit.def.sight ?? SIGHT[unit.def.kind];
  const steps = unit.level - 1;
  const oldHealth = unit.stats.health;
  const oldMana = unit.stats.mana;
  for (const name of STAT_NAMES) {
    const grown = (growth[name] ?? 0) * steps;
    let flat = name === 'attackSpeed' ? base.attackSpeed : name === 'sight' ? eyes : base[name] + grown;
    const start = flat;
    let percent = name === 'attackSpeed' ? grown : 0;
    let total = 1;
    for (const mod of unit.mods.values()) {
      flat += mod.flat?.[name] ?? 0;
      percent += mod.percent?.[name] ?? 0;
      total += mod.total?.[name] ?? 0;
    }
    unit.stats[name] = Math.max(0, (flat + start * percent) * total);
  }
  if (unit.health > 0) {
    unit.health = Math.max(
      1,
      Math.min(unit.stats.health, unit.health + Math.max(0, unit.stats.health - oldHealth)),
    );
  }
  unit.mana = Math.min(unit.stats.mana, unit.mana + Math.max(0, unit.stats.mana - oldMana));
}

export function setMod(unit: Unit, key: string, mod: StatMod | null): void {
  if (mod) unit.mods.set(key, mod);
  else if (!unit.mods.delete(key)) return;
  unit.statsDirty = true;
}

export function abilityIn(unit: Unit, slot: Slot): AbilityState | undefined {
  for (const ability of unit.abilities) if (ability.slot === slot) return ability;
  return undefined;
}

export function isEnemy(a: Unit, b: Unit): boolean {
  return a.team !== b.team;
}

/** Whom abilities strike: living enemies, but neither buildings nor Lanterns. */
export function canStrike(source: Unit, unit: Unit): boolean {
  const { kind } = unit.def;
  return unit.alive && unit.team !== source.team && kind !== 'structure' && kind !== 'ward' && !unit.guarded;
}
