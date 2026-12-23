import { content, rivalOf } from '../content/index.ts';
import type { Command, TrainingCommand } from '../sim/core/commands.ts';
import { DUSK } from '../sim/core/constants.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { canSee } from '../sim/systems/vision.ts';
import { PLAYER_TEAM, SnapshotEncoder } from './encode.ts';
import type { FromWorker } from './protocol.ts';

/** Owns one running match. Free of worker specifics, so tests can drive it directly. */
export class SimHost {
  readonly world: World;
  readonly player: Unit;
  private readonly encoder = new SnapshotEncoder();
  private readonly spare: ArrayBuffer[] = [];
  private ack = 0;
  private sentVisuals = -1;
  private readonly clock: () => number;

  constructor(
    options: { seed: number; map: string; champion: string; level: number },
    clock: () => number = () => 0,
  ) {
    this.clock = clock;
    this.world = new World(content, { seed: options.seed, map: options.map });
    const { start, rival } = this.world.map;
    this.player = this.world.spawn({ def: options.champion, team: PLAYER_TEAM, x: start.x, y: start.y });
    this.world.train(this.player, { type: 'setLevel', level: options.level });
    if (rival) this.world.spawn({ def: rivalOf(options.champion), team: DUSK, ...rival, facing: Math.PI });
    for (const unit of this.world.units) {
      if (unit !== this.player && unit.def.kind === 'champion') {
        this.world.train(unit, { type: 'setLevel', level: options.level });
      }
    }
    this.world.events.length = 0;
  }

  command(seq: number, command: Command): void {
    this.world.issue(this.player.id, command);
    this.ack = Math.max(this.ack, seq);
  }

  train(command: TrainingCommand): void {
    this.world.train(this.player, command);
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
