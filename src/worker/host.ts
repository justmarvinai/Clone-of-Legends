import { Director } from '../bots/director.ts';
import { fillTeam } from '../bots/lineup.ts';
import { content, rivalOf } from '../content/index.ts';
import type { Command } from '../sim/core/commands.ts';
import { DAWN, DT, DUSK } from '../sim/core/constants.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { canSee } from '../sim/systems/vision.ts';
import { SnapshotEncoder } from './encode.ts';
import { readMinds } from './minds.ts';
import type { FromWorker, HostCommand, MatchView, MindsView, Seat, StartOptions } from './protocol.ts';
import { Reporter } from './report.ts';

/** Ticks between two reports about the match. */
const REPORT_EVERY = 6;
const MINDS_EVERY = 12;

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
  private readonly showsMinds: boolean;

  /** Plays the other nine champions of a full match. */
  private director: Director | null = null;
  private reporter: Reporter | null = null;

  constructor(options: StartOptions, clock: () => number = () => 0) {
    this.clock = clock;
    this.showsMinds = options.minds ?? false;
    this.world = new World(content, { seed: options.seed, map: options.map });
    this.rivalDef = rivalOf(options.champion);
    this.player = options.seat ? this.takeSeat(options, options.seat) : this.enterYard(options);
    this.world.events.length = 0;
  }

  private takeSeat({ champion, seed, difficulty = 'adept', minute = 0, at }: StartOptions, seat: Seat): Unit {
    const { world } = this;
    const player = world.join(champion, seat.team, seat.role, seat);
    for (const team of [0, 1] as const) fillTeam(world, team, seed);
    const levels = [difficulty, difficulty] as const;
    if (minute > 0) this.runAhead(minute * 60, new Director(world, seed, { levels }));
    if (at) world.grid.nearestWalkable(at[0], at[1], player.def.radius, player);
    this.director = new Director(world, seed, { levels, humans: [player.id] });
    this.reporter = new Reporter(world, player);
    return player;
  }

  private enterYard({ champion, level }: StartOptions): Unit {
    const { world } = this;
    const { start } = world.map;
    const player = world.spawn({ def: champion, team: DAWN, x: start.x, y: start.y });
    world.train(player, { type: 'setLevel', level });
    if (world.map.rival) this.rival = this.callRival(player);
    for (const unit of world.units) {
      if (unit !== player && unit.def.kind === 'champion') world.train(unit, { type: 'setLevel', level });
    }
    this.runAhead(world.map.lead ?? 0);
    return player;
  }

  private runAhead(seconds: number, director?: Director): void {
    const { world } = this;
    for (let left = Math.round(seconds / DT); left > 0; left--) {
      director?.update(world);
      world.step();
      director?.listen(world);
      world.events.length = 0;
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
    if (!world.map.rival || on === (this.rival !== null)) return;
    if (on) this.rival = this.callRival(this.player);
    else {
      world.dismiss(this.rival!);
      this.rival = null;
    }
  }

  private callRival({ level }: Unit): Unit {
    const { world } = this;
    const rival = world.spawn({ def: this.rivalDef, team: DUSK, ...world.map.rival!, facing: Math.PI });
    world.train(rival, { type: 'setLevel', level });
    return rival;
  }

  /** News about the match when it is time for them. */
  report(): MatchView | null {
    const { world, reporter } = this;
    if (!reporter || !world.match || world.tick % REPORT_EVERY !== 1) return null;
    return reporter.report(world, world.match);
  }

  /** What the bots think, when somebody wants to know. */
  minds(): MindsView | null {
    const { world, director, showsMinds } = this;
    return showsMinds && director && world.tick % MINDS_EVERY === 1 ? readMinds(world, director) : null;
  }

  recycle(buffer: ArrayBuffer): void {
    if (this.spare.length < 8) this.spare.push(buffer);
  }

  tick(): Extract<FromWorker, { type: 'snapshot' }> {
    const { world, encoder } = this;
    const started = this.clock();
    this.director?.update(world);
    world.step();
    this.director?.listen(world);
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

  /** Events of units the player cannot see stay secret. News, takedowns and fallen structures are for everybody. */
  private isKnown(event: SimEvent): boolean {
    const { player, world } = this;
    switch (event.type) {
      case 'news':
      case 'victory':
      case 'takedown':
      case 'fallen':
      case 'relit':
        return true;
      case 'gold':
      case 'shopping':
      case 'refused':
      case 'castRejected':
        return event.unit === player.id;
      case 'ping':
        return event.team === player.team;
      case 'camp':
        return world.unit(event.unit)?.team === player.team;
      case 'damage':
        if (event.source === player.id || event.target === player.id) return true;
        return this.isSeen(event.target);
      case 'heal':
        return this.isSeen(event.target);
      case 'zone':
        return !world.sight || player.team === 2 || world.sight.sees(player.team, event.x, event.y);
      default:
        return this.isSeen(event.unit);
    }
  }

  private isSeen(id: number): boolean {
    const unit = this.world.unit(id);
    return !unit || canSee(this.world, this.player.team, unit);
  }
}
