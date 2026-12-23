import { NavGrid } from '../nav/grid.ts';
import { Pathfinder } from '../nav/pathfinder.ts';
import { type Barrier, updateBarriers } from '../systems/barriers.ts';
import { updateCasting } from '../systems/casting.ts';
import { updateCombat } from '../systems/combat.ts';
import { reviveUnit } from '../systems/death.ts';
import { updateMotion } from '../systems/motion.ts';
import { separateUnits, updateMovement } from '../systems/movement.ts';
import { applyCommand } from '../systems/orders.ts';
import { type Projectile, updateProjectiles } from '../systems/projectiles.ts';
import { updateStatuses } from '../systems/status.ts';
import { updateVision } from '../systems/vision.ts';
import { updateWaves } from '../systems/waves.ts';
import { updateZones, type Zone } from '../systems/zones.ts';
import type { Command, TrainingCommand } from './commands.ts';
import { DT, type SLOTS, THINK_RATE, TICK_RATE } from './constants.ts';
import type { Content, MapDef, MapSpawn } from './defs.ts';
import type { SimEvent } from './events.ts';
import { Rng } from './rng.ts';
import { createUnit, refreshStats, type Unit } from './unit.ts';

const THINK_TICKS = Math.round(TICK_RATE / THINK_RATE);
/** Levels at which the ultimate gains a rank. */
const ULTIMATE_LEVELS = [6, 10, 14];
export const MAX_LEVEL = 16;
/** Seconds. Longer than the flight of any shot that may still name the unit. */
const FALLEN_TIME = 2;

export interface WorldOptions {
  seed: number;
  map: string;
  /** Units placed in addition to the map's own spawns. */
  spawns?: MapSpawn[];
  /** Leave out the units that belong to the map. */
  empty?: boolean;
}

export class World {
  readonly content: Content;
  readonly map: MapDef;
  readonly grid: NavGrid;
  readonly pathfinder: Pathfinder;
  readonly rng: Rng;
  readonly units: Unit[] = [];
  readonly projectiles: Projectile[] = [];
  readonly zones: Zone[] = [];
  readonly barriers: Barrier[] = [];
  /** Filled during a tick. The host reads and clears it. */
  readonly events: SimEvent[] = [];
  tick = 0;
  time = 0;
  readonly training = { noCooldowns: false, freeMana: false };
  private readonly byId = new Map<number, Unit>();
  private readonly pending: { unit: number; command: Command }[] = [];
  private readonly timers: { at: number; run: () => void }[] = [];
  private lastId = 0;

  constructor(content: Content, options: WorldOptions) {
    this.content = content;
    const map = content.maps.find((candidate) => candidate.id === options.map);
    if (!map) throw new Error(`Unknown map: ${options.map}`);
    this.map = map;
    this.grid = new NavGrid(map);
    this.pathfinder = new Pathfinder(this.grid);
    this.rng = new Rng(options.seed);
    if (!options.empty) for (const spawn of map.spawns) this.spawn(spawn);
    for (const spawn of options.spawns ?? []) this.spawn(spawn);
  }

  nextId(): number {
    return ++this.lastId;
  }

  unit(id: number): Unit | undefined {
    return this.byId.get(id);
  }

  emit(event: SimEvent): void {
    this.events.push(event);
  }

  spawn(spawn: MapSpawn): Unit {
    const defIndex = this.content.units.findIndex((def) => def.id === spawn.def);
    if (defIndex < 0) throw new Error(`Unknown unit: ${spawn.def}`);
    const unit = createUnit(this.nextId(), this.content.units[defIndex], defIndex, spawn);
    this.units.push(unit);
    this.byId.set(unit.id, unit);
    this.setLevel(unit, 1);
    this.emit({ type: 'spawn', unit: unit.id });
    return unit;
  }

  /** Number of the tick that is closest to a time in seconds. */
  ticksFor(seconds: number): number {
    return Math.round(seconds * TICK_RATE);
  }

  /** Queues a command. It takes effect at the start of the next tick. */
  issue(unit: number, command: Command): void {
    this.pending.push({ unit, command });
  }

  /** Runs something after a delay in seconds, at the end of that tick. */
  later(seconds: number, run: () => void): void {
    this.timers.push({ at: this.tick + this.ticksFor(seconds), run });
  }

  private runTimers(): void {
    for (let i = 0; i < this.timers.length; i++) {
      if (this.timers[i].at > this.tick) continue;
      const [{ run }] = this.timers.splice(i--, 1);
      run();
    }
  }

  setLevel(unit: Unit, level: number): void {
    unit.level = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)));
    unit.statsDirty = true;
    refreshStats(unit);
    assignRanks(unit);
    this.emit({ type: 'levelUp', unit: unit.id, level: unit.level });
  }

  train(unit: Unit, command: TrainingCommand): void {
    switch (command.type) {
      case 'setLevel':
        this.setLevel(unit, command.level);
        unit.health = unit.stats.health;
        unit.mana = unit.stats.mana;
        break;
      case 'noCooldowns':
        this.training.noCooldowns = command.on;
        if (command.on) for (const ability of unit.abilities) ability.readyAt = 0;
        break;
      case 'freeMana':
        this.training.freeMana = command.on;
        if (command.on) unit.mana = unit.stats.mana;
        break;
      case 'resetUnits':
        for (const other of this.units) if (other.def.kind !== 'champion') other.health = other.stats.health;
        for (const other of this.units) {
          if (other.def.kind !== 'champion') this.sendHome(other);
        }
        break;
    }
  }

  private sendHome(unit: Unit): void {
    unit.motion = null;
    unit.lift = 0;
    unit.statuses.length = 0;
    unit.respawnAt = 0;
    applyCommand(this, unit, { type: 'stop' });
    reviveUnit(this, unit);
  }

  noCooldowns(unit: Unit): boolean {
    return this.training.noCooldowns && unit.def.kind === 'champion';
  }

  freeMana(unit: Unit): boolean {
    return this.training.freeMana && unit.def.kind === 'champion';
  }

  step(): void {
    this.tick++;
    this.time = this.tick * DT;

    for (const { unit, command } of this.pending) {
      const actor = this.byId.get(unit);
      if (actor) applyCommand(this, actor, command);
    }
    this.pending.length = 0;

    for (const unit of this.units) {
      if (!unit.alive) {
        if (this.time >= unit.respawnAt) reviveUnit(this, unit);
        continue;
      }
      if (unit.def.think && (this.tick + unit.id) % THINK_TICKS === 0) unit.def.think(this, unit);
      updateStatuses(this, unit);
      unit.def.passive?.onTick?.(this, unit, unit.def.passive.values);
      refreshStats(unit);
      regenerate(unit);
      updateCasting(this, unit);
    }
    for (const unit of this.units) {
      if (!unit.alive) continue;
      updateMotion(this, unit);
      if (!unit.motion) updateCombat(this, unit);
      updateMovement(this, unit);
    }
    separateUnits(this);
    updateBarriers(this);
    updateProjectiles(this);
    updateZones(this);
    this.runTimers();
    updateWaves(this);
    this.clearFallen();
    updateVision(this);
  }

  /** Takes a unit out of the match for good. It fades like a fallen one, but nobody is credited. */
  dismiss(unit: Unit): void {
    unit.alive = false;
    unit.health = 0;
    unit.respawnAt = Infinity;
    unit.lastDamagedAt = this.time;
  }

  /** Units that never come back leave the world a moment after they fell. */
  private clearFallen(): void {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i];
      if (unit.alive || unit.respawnAt !== Infinity || this.time - unit.lastDamagedAt < FALLEN_TIME) continue;
      this.units.splice(i, 1);
      this.byId.delete(unit.id);
    }
  }

  /** Number that depends on the whole visible state. Equal runs give equal hashes. */
  hash(): number {
    const mixer = new StateMixer();
    mixer.add(this.tick);
    mixer.add(this.rng.fingerprint());
    for (const unit of this.units) {
      mixer.add(unit.x);
      mixer.add(unit.y);
      mixer.add(unit.facing);
      mixer.add(unit.health);
      mixer.add(unit.mana);
      mixer.add(unit.attackReadyAt);
      for (const ability of unit.abilities) mixer.add(ability.readyAt);
    }
    for (const shot of this.projectiles) {
      if (!shot.active) continue;
      mixer.add(shot.x);
      mixer.add(shot.y);
    }
    for (const barrier of this.barriers) {
      mixer.add(barrier.x);
      mixer.add(barrier.y);
    }
    return mixer.value;
  }
}

function regenerate(unit: Unit): void {
  unit.health = Math.min(unit.stats.health, unit.health + unit.stats.healthRegen * DT);
  unit.mana = Math.min(unit.stats.mana, unit.mana + unit.stats.manaRegen * DT);
}

/** Spends all skill points in the usual order: ultimate when possible, then Q, E, W. */
function assignRanks(unit: Unit): void {
  for (const ability of unit.abilities) ability.rank = ability.def.maxRank === 1 ? 1 : 0;
  for (let level = 1; level <= unit.level; level++) {
    const cap = Math.ceil(level / 2);
    const ultimate = unit.abilities.find((ability) => ability.slot === 'R');
    if (ultimate && ULTIMATE_LEVELS.includes(level) && ultimate.rank < ultimate.def.maxRank) {
      ultimate.rank++;
      continue;
    }
    const basics = unit.abilities.filter(
      ({ slot, def, rank }) =>
        (slot === 'Q' || slot === 'W' || slot === 'E') && rank < Math.min(cap, def.maxRank),
    );
    // One rank everywhere first, then maximise in priority order.
    basics.sort((a, b) => Number(a.rank > 0) - Number(b.rank > 0) || PRIORITY[a.slot] - PRIORITY[b.slot]);
    if (basics.length > 0) basics[0].rank++;
  }
}

const PRIORITY = Object.fromEntries(['Q', 'E', 'W', 'R', 'D', 'F'].map((slot, i) => [slot, i])) as Record<
  (typeof SLOTS)[number],
  number
>;

class StateMixer {
  value = 0x811c9dc5;
  private readonly view = new DataView(new ArrayBuffer(8));

  add(number: number): void {
    this.view.setFloat64(0, number);
    for (let offset = 0; offset < 8; offset += 4) {
      this.value = Math.imul(this.value ^ this.view.getInt32(offset), 0x01000193);
      this.value = (this.value ^ (this.value >>> 13)) >>> 0;
    }
  }
}
