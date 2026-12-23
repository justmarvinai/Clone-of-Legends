import { content, rivalOf } from '../content/index.ts';
import type { Command } from '../sim/core/commands.ts';
import { DT, DUSK } from '../sim/core/constants.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { canSee } from '../sim/systems/vision.ts';
import { PLAYER_TEAM, SnapshotEncoder } from './encode.ts';
import type { FromWorker, HostCommand } from './protocol.ts';

/** Owns one running match. Free of worker specifics, so tests can drive it directly. */
export class SimHost {
  readonly world: World;
  readonly player: Unit;
  private readonly encoder = new SnapshotEncoder();
  private readonly spare: ArrayBuffer[] = [];
  private rival: Unit | null = null;
  private readonly rivalDef: string;
  private ack = 0;
  private sentVisuals = -1;
  private readonly clock: () => number;

  constructor(
    options: { seed: number; map: string; champion: string; level: number },
    clock: () => number = () => 0,
  ) {
    this.clock = clock;
    this.world = new World(content, { seed: options.seed, map: options.map });
    this.rivalDef = rivalOf(options.champion);
    const { start } = this.world.map;
    this.player = this.world.spawn({ def: options.champion, team: PLAYER_TEAM, x: start.x, y: start.y });
    this.world.train(this.player, { type: 'setLevel', level: options.level });
    this.setOpponent(true);
    for (const unit of this.world.units) {
      if (unit !== this.player && unit.def.kind === 'champion') {
        this.world.train(unit, { type: 'setLevel', level: options.level });
      }
    }
    this.runAhead(this.world.map.lead ?? 0);
    this.world.events.length = 0;
  }

  private runAhead(seconds: number): void {
    for (let left = Math.round(seconds / DT); left > 0; left--) {
      this.world.step();
      this.world.events.length = 0;
    }
  }

  command(seq: number, command: Command): void {
    this.world.issue(this.player.id, command);
    this.ack = Math.max(this.ack, seq);
  }

  train(command: HostCommand): void {
    if (command.type === 'opponent') {
      this.setOpponent(command.on);
      return;
    }
    this.world.train(this.player, command);
    // The sparring partner keeps the level of the player.
    if (command.type === 'setLevel' && this.rival?.alive) this.world.train(this.rival, command);
  }

  private setOpponent(on: boolean): void {
    const { world } = this;
    const { rival: place } = world.map;
    if (!place || on === (this.rival !== null)) return;
    if (on) {
      this.rival = world.spawn({ def: this.rivalDef, team: DUSK, ...place, facing: Math.PI });
      world.train(this.rival, { type: 'setLevel', level: this.player.level });
    } else {
      world.dismiss(this.rival!);
      this.rival = null;
    }
  }

  recycle(buffer: ArrayBuffer): void {
    if (this.spare.length < 8) this.spare.push(buffer);
  }

  tick(): Extract<FromWorker, { type: 'snapshot' }> {
    const { world, encoder } = this;
    const started = this.clock();
    world.step();
    const buffer = encoder.encode(world, this.player, this.spare.pop());
    const cost = this.clock() - started;
    const events = world.events.filter((event) => this.isKnown(event));
    world.events.length = 0;
    const grown = encoder.visuals.length !== this.sentVisuals;
    this.sentVisuals = encoder.visuals.length;
    return {
      type: 'snapshot',
      tick: world.tick,
      ack: this.ack,
      buffer,
      units: encoder.units,
      projectiles: encoder.projectiles,
      zones: encoder.zones,
      barriers: encoder.barriers,
      events,
      cost,
      ...(grown ? { visuals: encoder.visuals.slice() } : {}),
    };
  }

  /** Events of units the player cannot see stay secret. Damage involving the player is always felt. */
  private isKnown(event: SimEvent): boolean {
    let id = 0;
    if (event.type === 'damage') {
      if (event.source === this.player.id || event.target === this.player.id) return true;
      id = event.target;
    } else if (event.type === 'heal') {
      id = event.target;
    } else if (event.type !== 'zone') {
      id = event.unit;
    }
    const unit = id ? this.world.unit(id) : undefined;
    return !unit || canSee(this.world, PLAYER_TEAM, unit);
  }
}
