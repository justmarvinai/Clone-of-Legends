import { NavGrid } from '../nav/grid.ts';
import { Pathfinder } from '../nav/pathfinder.ts';
import { SightGrid } from '../nav/sight.ts';
import { type Barrier, updateBarriers } from '../systems/barriers.ts';
import { updateCamps } from '../systems/camps.ts';
import { updateCasting } from '../systems/casting.ts';
import { updateColossus } from '../systems/colossus.ts';
import { updateCombat } from '../systems/combat.ts';
import { moveDaylight } from '../systems/daylight.ts';
import { killUnit, reviveUnit } from '../systems/death.ts';
import { updateEclipse } from '../systems/eclipse.ts';
import { updateIncome } from '../systems/economy.ts';
import { updateHeroes } from '../systems/heroes.ts';
import { assignRanks, learnFixed, MAX_LEVEL } from '../systems/levels.ts';
import { updateMotion } from '../systems/motion.ts';
import { separateUnits, updateMovement } from '../systems/movement.ts';
import { applyCommand } from '../systems/orders.ts';
import { type Projectile, updateProjectiles } from '../systems/projectiles.ts';
import { updateSiegeback } from '../systems/siegeback.ts';
import { updateStatuses } from '../systems/status.ts';
import { updateGuards, updateStructures } from '../systems/structures.ts';
import { type Flare, updateVision } from '../systems/vision.ts';
import { updateWatchposts } from '../systems/watchposts.ts';
import { updateWaves } from '../systems/waves.ts';
import { updateZones, type Zone } from '../systems/zones.ts';
import type { Command, TrainingCommand } from './commands.ts';
import { DT, THINK_RATE, TICK_RATE } from './constants.ts';
import type { Content } from './defs.ts';
import { addEffect, type EffectDef, updateEffects } from './effects.ts';
import type { SimEvent } from './events.ts';
import { createHero, type Role } from './hero.ts';
import type { Loadout } from './items.ts';
import { type MapDef, type MapSpawn, TIER } from './mapdef.ts';
import { createMatch, type Match } from './match.ts';
import { Neighbours } from './neighbours.ts';
import { Rng } from './rng.ts';
import { createUnit, refreshStats, type Unit } from './unit.ts';

const THINK_TICKS = Math.round(TICK_RATE / THINK_RATE);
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
  readonly neighbours: Neighbours;
  readonly rng: Rng;
  readonly units: Unit[] = [];
  readonly projectiles: Projectile[] = [];
  readonly zones: Zone[] = [];
  readonly barriers: Barrier[] = [];
  readonly flares: Flare[] = [];
  /** Champions who take part in the match, in the order in which they joined. */
  readonly heroes: Unit[] = [];
  /** Only on maps with fog. */
  readonly sight: SightGrid | null;
  /** Only on maps with full rules. */
  readonly match: Match | null;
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
    this.neighbours = new Neighbours(map.width, map.height);
    this.sight = map.fog ? new SightGrid(this.grid, map) : null;
    this.rng = new Rng(options.seed);
    const { match } = map;
    this.match = match ? createMatch(match.rules, match.camps, match.watchposts.length) : null;
    if (!options.empty) for (const spawn of map.spawns) this.spawn(spawn);
    for (const spawn of options.spawns ?? []) this.spawn(spawn);
    if (this.match) {
      updateGuards(this.match);
      moveDaylight(this.match);
    }
  }

  /** Looks up a buff or Sigil. */
  effect(id: string): EffectDef {
    const def = this.content.effects.find((candidate) => candidate.id === id);
    if (!def) throw new Error(`Unknown effect: ${id}`);
    return def;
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
    unit.bornAt = this.time;
    unit.brush = this.grid.brushAt(unit.x, unit.y);
    this.units.push(unit);
    this.byId.set(unit.id, unit);
    if (unit.def.passive) addEffect(this, unit, unit.def.passive, { key: 'passive' });
    if (unit.def.kind === 'structure') {
      this.grid.occupy(unit.x, unit.y, unit.def.radius);
      this.match?.structures.push(unit);
    }
    if (unit.def.kind === 'champion' && !this.match) assignRanks(unit);
    learnFixed(unit);
    this.emit({ type: 'spawn', unit: unit.id });
    return unit;
  }

  /** Lets a champion take part in the match, with its Talismans, Oaths, gold and a first skill point. */
  join(def: string, team: 0 | 1, role: Role, loadout: Loadout): Unit {
    const { match } = this.map;
    if (!match) throw new Error(`${this.map.id} has no match`);
    const { rules, hearths } = match;
    const seat = this.heroes.filter((unit) => unit.team === team).length;
    const angle = (seat / 5) * Math.PI * 2 + (team === 0 ? 0 : Math.PI);
    const home = hearths[team];
    const x = home.x + Math.cos(angle) * 3;
    const y = home.y + Math.sin(angle) * 3;
    const unit = this.spawn({ def, team, x, y, facing: team === 0 ? 0 : Math.PI, loadout });
    unit.hero = createHero(role, loadout, rules.startGold, rules.lantern.charges);
    this.heroes.push(unit);
    loadout.talismans.forEach((id, i) => {
      const talisman = this.content.talismans.find((candidate) => candidate.id === `talisman.${id}`);
      if (!talisman) throw new Error(`Unknown Talisman: ${id}`);
      const slot = i === 0 ? 'D' : 'F';
      const old = unit.abilities.findIndex((ability) => ability.slot === slot);
      if (old >= 0) unit.abilities.splice(old, 1);
      unit.abilities.push({ slot, def: talisman, rank: 1, readyAt: 0, duration: 0 });
    });
    for (const ability of this.content.common) {
      unit.abilities.push({ slot: ability.slot, def: ability.def, rank: 1, readyAt: 0, duration: 0 });
    }
    for (const id of loadout.oaths) {
      const oath = this.content.oaths.find((candidate) => candidate.id === id);
      if (!oath) throw new Error(`Unknown Oath: ${id}`);
      addEffect(this, unit, oath.effect, { key: `oath.${id}` });
    }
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

  /** Sets a level and spends all points in the usual order. For monsters, minions and training. */
  setLevel(unit: Unit, level: number): void {
    unit.level = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)));
    unit.statsDirty = true;
    refreshStats(unit);
    if (unit.def.kind !== 'champion') return;
    assignRanks(unit);
    this.emit({ type: 'levelUp', unit: unit.id, level: unit.level });
  }

  /** One level more in a match. Points are spent by whoever plays the champion. */
  raiseLevel(unit: Unit): void {
    unit.level = Math.min(MAX_LEVEL, unit.level + 1);
    unit.statsDirty = true;
    refreshStats(unit);
    this.emit({ type: 'levelUp', unit: unit.id, level: unit.level });
  }

  /** Ends the match. */
  finish(winner: 0 | 1, surrender: boolean): void {
    const { match } = this;
    if (!match || match.winner >= 0) return;
    match.winner = winner;
    match.endedAt = this.time;
    this.emit({ type: 'victory', team: winner, surrender });
  }

  surrender(unit: Unit): void {
    const { match } = this;
    if (!match || unit.team === 2 || this.time < match.rules.surrenderFrom) return;
    this.finish(unit.team === 0 ? 1 : 0, true);
    // Whoever gives up lets their light go out.
    const well = match.structures.find(
      ({ team, spawn }) => team === unit.team && spawn.tier === TIER.daywell,
    );
    if (well) killUnit(this, well, well);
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
    this.neighbours.fill(this.units);

    for (const { unit, command } of this.pending) {
      const actor = this.byId.get(unit);
      if (actor) applyCommand(this, actor, command);
    }
    this.pending.length = 0;

    // A coin decides who acts first. Waves march in step, so any fixed order would favour one side.
    const count = this.units.length;
    const back = this.rng.int(2) === 1;
    for (let i = 0; i < count; i++) {
      const unit = this.units[back ? count - 1 - i : i];
      if (!unit.alive) {
        if (this.time >= unit.respawnAt) reviveUnit(this, unit);
        continue;
      }
      if (unit.expiresAt <= this.time) {
        this.dismiss(unit);
        continue;
      }
      if (unit.def.think && (this.tick + unit.id) % THINK_TICKS === 0) unit.def.think(this, unit);
      updateStatuses(this, unit);
      updateEffects(this, unit);
      refreshStats(unit);
      regenerate(unit);
      updateCasting(this, unit);
    }
    for (let i = 0; i < count; i++) {
      const unit = this.units[back ? count - 1 - i : i];
      if (!unit.alive) continue;
      updateMotion(this, unit);
      if (!unit.motion) updateCombat(this, unit);
      updateMovement(this, unit);
      unit.brush = this.grid.brushAt(unit.x, unit.y);
    }
    separateUnits(this);
    updateBarriers(this);
    updateProjectiles(this);
    updateZones(this);
    this.runTimers();
    // After the end the world stands, but nothing new arrives.
    if (this.match && this.match.winner < 0) this.runMatch(this.match);
    if (!this.match || this.match.winner < 0) updateWaves(this);
    this.clearFallen();
    updateVision(this);
  }

  private runMatch(match: Match): void {
    if (this.tick === 1) this.emit({ type: 'news', news: 'start', team: 2, x: 0, y: 0 });
    updateIncome(this, match.rules);
    updateHeroes(this);
    updateStructures(this, match);
    updateCamps(this, match);
    updateSiegeback(this, match);
    updateColossus(this, match);
    updateEclipse(this, match);
    updateWatchposts(this, match);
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
      // Ruins stay where they are.
      if (this.match && unit.def.kind === 'structure') continue;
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
      if (unit.hero) mixer.add(unit.hero.gold);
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
