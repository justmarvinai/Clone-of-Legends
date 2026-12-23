import { content } from '../../content/index.ts';
import type { Command } from '../../sim/core/commands.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import {
  ABILITY_SLOTS,
  FLAG,
  type FromWorker,
  type HostCommand,
  type Seat,
  type ToWorker,
  type UnitView,
} from '../../worker/protocol.ts';
import { useSettings } from '../app/settings.ts';
import { Mixer } from '../audio/mixer.ts';
import { Controls } from '../input/controls.ts';
import { drawAim } from '../render/aiming.ts';
import type { Picture } from '../render/picture.ts';
import { text } from '../ui/text.ts';
import { Benchmark } from './benchmark.ts';
import { DamageMeter, useHud } from './hud.ts';
import { follow, resetMatch, useMatch } from './match.ts';
import { Meter } from './meter.ts';
import { writeReport } from './report.ts';
import { SnapshotBuffer } from './snapshots.ts';

const HUD_INTERVAL = 33;
const PERF_INTERVAL = 500;

export interface SessionOptions {
  map: string;
  champion: string;
  level: number;
  seed: number;
  /** Takes a seat in a full match. Without it the champion trains alone. */
  seat?: Seat;
  /** Measures the quality levels while the camera glides over a crowded fight. */
  benchmark?: boolean;
}

/** One running match on the client: connects worker, picture, sound, input and interface. */
export class Session {
  readonly meter = new Meter();
  private readonly picture: Picture;
  private readonly mixer = new Mixer();
  private readonly controls: Controls;
  private readonly snapshots = new SnapshotBuffer();
  private readonly damage = new DamageMeter();
  private readonly worker: Worker;
  private readonly abort = new AbortController();
  private readonly cursor = { x: 0, y: 0 };
  private readonly canvas: HTMLCanvasElement;
  private readonly benchmark: Benchmark | null;
  private player = 0;
  private seq = 0;
  private raf = 0;
  private lastFrame = 0;
  private lastHud = 0;
  private lastPerf = 0;
  private clock = 0;
  private paused = false;
  private disposed = false;
  private started = false;
  private looking = false;
  private readonly corners = Array.from({ length: 4 }, () => ({ x: 0, y: 0 }));
  private readonly wasReady = new Map<string, boolean>();

  constructor(canvas: HTMLCanvasElement, picture: Picture, options: SessionOptions) {
    this.canvas = canvas;
    this.picture = picture;
    this.benchmark = options.benchmark ? new Benchmark() : null;
    const { rig, stage, effects } = picture;
    this.controls = new Controls(canvas, {
      send: (command, at) => this.send(command, at),
      // Computed at the moment of the click. The value of the last frame would miss fast mouse flicks.
      ground: () => {
        this.updateCursor();
        return this.cursor;
      },
      hovered: () => {
        this.updateCursor();
        return picture.actors.hovered;
      },
      aimable: (slot) => (this.snapshots.abilities[ABILITY_SLOTS.indexOf(slot)]?.rank ?? 0) > 0,
      mark: (x, y, attack) => effects.click(x, y, attack),
      castMode: () => useSettings.getState().castMode,
      action: (type) => this.onAction(type),
      zoom: (steps) => rig.zoom(steps),
      drag: (dx, dy) => {
        if (!rig.locked) rig.drag(dx, dy, stage.height);
      },
    });
    this.controls.enabled = !this.benchmark;
    this.mixer.start();
    this.resize();
    this.applySettings();
    const { signal } = this.abort;
    signal.addEventListener(
      'abort',
      useSettings.subscribe(() => this.applySettings()),
    );
    window.addEventListener('resize', () => this.resize(), { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.pause(true), { signal });

    this.worker = new Worker(new URL('../../worker/main.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data);
    const { map, champion, level, seed, seat } = options;
    this.post({ type: 'start', map, champion, level, seed, seat });
  }

  /** Runs once the first snapshots are here, so that every figure is prepared before the curtain opens. */
  private async begin(): Promise<void> {
    this.started = true;
    this.snapshots.sample(performance.now(), () => {});
    await this.picture.warmUp(this.snapshots);
    if (this.disposed) return;
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame((now) => this.frame(now));
    useHud.setState({ ready: true, paused: false });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.controls.dispose();
    this.worker.terminate();
    this.mixer.dispose();
    this.picture.dispose();
    useHud.setState({ ready: false, paused: false, perf: null, abilities: [], benchmark: null });
  }

  private post(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }

  private send(command: Command, at: number): void {
    this.seq++;
    this.meter.input(this.seq, at);
    this.post({ type: 'command', seq: this.seq, command });
  }

  train(command: HostCommand): void {
    this.post({ type: 'train', command });
  }

  /** Moves the line between day and dusk. In a real match the wells decide about it. */
  setDaylight(offset: number): void {
    this.picture.world.field.border = offset;
  }

  pause(on: boolean): void {
    if (this.paused === on) return;
    this.paused = on;
    this.controls.enabled = !on && !this.benchmark;
    if (on) this.controls.releaseAll();
    this.post({ type: 'pause', on });
    useHud.setState({ paused: on });
  }

  private onAction(type: 'lock' | 'overlay' | 'menu'): void {
    const settings = useSettings.getState();
    if (type === 'lock') settings.set({ cameraLocked: !settings.cameraLocked });
    else if (type === 'overlay') settings.set({ overlay: !settings.overlay });
    else this.pause(!this.paused);
  }

  private applySettings(): void {
    const { cameraLocked, volume, shake, quality, dynamicResolution } = useSettings.getState();
    const { rig, effects, stage } = this.picture;
    rig.locked = cameraLocked && !this.benchmark;
    effects.shakeScale = shake;
    this.mixer.setVolume(volume);
    if (this.benchmark) {
      this.picture.setQuality(this.benchmark.level, false);
    } else if (stage.level !== quality || stage.governor.enabled !== dynamicResolution) {
      this.picture.setQuality(quality, dynamicResolution);
      this.meter.reset();
    }
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    this.picture.resize(
      Math.max(1, clientWidth || window.innerWidth),
      Math.max(1, clientHeight || window.innerHeight),
    );
  }

  private receive(message: FromWorker): void {
    if (message.type === 'ready') {
      const { player, team } = message;
      this.player = player;
      this.mixer.player = player;
      this.picture.setViewer(player, team);
      resetMatch(player, team);
      return;
    }
    if (message.type === 'match') {
      useMatch.setState({ view: message.view });
      this.picture.world.follow(message.view);
      return;
    }
    this.snapshots.push(message, performance.now());
    this.meter.tick(message.cost);
    this.post({ type: 'recycle', buffer: message.buffer }, [message.buffer]);
    if (!this.started && message.tick > 3) void this.begin();
  }

  private onEvent(event: SimEvent): void {
    const { effects, actors } = this.picture;
    effects.onEvent(event);
    follow(event, this.snapshots.simTime);
    this.mixer.onEvent(event, (id) => actors.get(id));
    if (event.type === 'damage' && event.source === this.player) {
      this.damage.add(this.snapshots.simTime, event.amount);
      this.damage.lastHit = event.amount;
    } else if (event.type === 'castRejected' || event.type === 'refused') {
      useHud.setState({ notice: { text: text.reject[event.reason], at: this.clock } });
    }
  }

  private frame(now: number): void {
    this.raf = requestAnimationFrame((next) => this.frame(next));
    const started = performance.now();
    const interval = now - this.lastFrame;
    this.lastFrame = now;
    const dt = Math.min(0.05, interval / 1000);
    // Movements take small steps, but effects must end on time even when the picture stutters.
    if (!this.paused) this.clock += Math.min(1, interval / 1000);

    this.controls.update(started);
    if (this.snapshots.sample(started, (event) => this.onEvent(event))) this.draw(this.paused ? 0 : dt);
    this.meter.shown(this.snapshots.shownAck, performance.now());
    const work = performance.now() - started;
    this.meter.frame(interval, work);
    const { stage } = this.picture;
    stage.adapt(interval, work);
    if (this.benchmark && !this.paused) this.measure(this.benchmark, interval, work);
    this.publish(now);
  }

  private measure(benchmark: Benchmark, interval: number, work: number): void {
    const { stage } = this.picture;
    const { calls, triangles } = stage.counts;
    if (!benchmark.frame(interval, work, stage.timer.latest, calls, triangles)) return;
    if (benchmark.done) {
      useHud.setState({ results: benchmark.results.slice(), report: this.report(benchmark) });
      this.pause(true);
    } else this.picture.setQuality(benchmark.level, false);
  }

  private draw(dt: number): void {
    const { picture, snapshots, controls, mixer } = this;
    const { rig, effects } = picture;
    const hero = snapshots.units.get(this.player);
    if (controls.centering && hero) rig.centerOn(hero.x, hero.y);
    if (this.benchmark) rig.centerOn(Math.sin(this.clock * 0.35) * 7, Math.cos(this.clock * 0.22) * 2.5);
    picture.advance(snapshots, dt, this.clock, this.player, this.looking ? null : controls.scroll);
    this.updateCursor();
    mixer.ear.x = this.benchmark || !hero ? rig.focus.x : hero.x;
    mixer.ear.y = this.benchmark || !hero ? -rig.focus.z : hero.y;
    if (hero && hero.flags & FLAG.alive && !this.benchmark) {
      const rank = (slot: (typeof ABILITY_SLOTS)[number]) =>
        snapshots.abilities[ABILITY_SLOTS.indexOf(slot)].rank;
      const { previewSlot } = useHud.getState();
      drawAim(effects.decals, hero, content.units[hero.def], rank, controls.aim, previewSlot, this.cursor);
    }
    picture.render(this.player);
  }

  private updateCursor(): void {
    const { picture, controls, canvas } = this;
    picture.pick(controls.scroll.pointerX, controls.scroll.pointerY, this.cursor);
    const cursor = controls.aim ? 'aim' : picture.actors.hovered ? 'attack' : 'point';
    if (canvas.dataset.cursor !== cursor) canvas.dataset.cursor = cursor;
  }

  private publish(now: number): void {
    if (now - this.lastHud >= HUD_INTERVAL) {
      this.lastHud = now;
      this.publishHud();
    }
    if (now - this.lastPerf >= PERF_INTERVAL) {
      this.lastPerf = now;
      const { counts, timer, governor } = this.picture.stage;
      useHud.setState({
        perf: {
          ...this.meter.report(counts.calls, counts.triangles),
          gpuMs: timer.value,
          scale: governor.scale,
        },
        benchmark: this.benchmark && !this.benchmark.done ? this.benchmark.state : null,
      });
    }
  }

  private publishHud(): void {
    const hero = this.snapshots.units.get(this.player);
    if (!hero) return;
    for (const { slot, rank, remaining } of this.snapshots.abilities) {
      const ready = rank > 0 && remaining <= 0;
      if (ready && this.wasReady.get(slot) === false && !this.benchmark) this.mixer.play('ready', 0.22);
      this.wasReady.set(slot, rank > 0 ? ready : true);
    }
    useHud.setState({
      hero: hero.def,
      health: hero.health,
      maxHealth: hero.maxHealth,
      mana: hero.mana,
      maxMana: hero.maxMana,
      level: hero.level,
      gauge: hero.resource,
      range: hero.range,
      moveSpeed: hero.moveSpeed,
      attacksPerSecond: 1 / Math.max(0.1, hero.attackInterval),
      alive: (hero.flags & FLAG.alive) !== 0,
      abilities: this.snapshots.abilities.filter(({ rank }) => rank >= 0).map((ability) => ({ ...ability })),
      dps: this.damage.dps(this.snapshots.simTime),
      lastHit: this.damage.lastHit,
    });
  }

  /** Text the player can paste into the chat after a test. */
  report(benchmark?: Benchmark): string {
    return writeReport(this.picture.stage, this.meter, benchmark);
  }

  /** Sends an order from a button of the interface. */
  order(command: Command): void {
    this.send(command, performance.now());
  }

  /** Looks somewhere else, for example while the button is held on the minimap. */
  look(x: number, y: number): void {
    this.looking = true;
    this.picture.rig.centerOn(x, y);
  }

  /** The camera follows its own rules again. */
  lookBack(): void {
    this.looking = false;
  }

  /** Everything the minimap draws besides the match view: visible units and the four corners of the screen. */
  minimap(): { units: ReadonlyMap<number, UnitView>; corners: readonly { x: number; y: number }[] } {
    const { rig, stage } = this.picture;
    const { width, height } = stage;
    const places = [0, 0, width, 0, width, height, 0, height];
    this.corners.forEach((corner, i) => {
      rig.pick(places[i * 2], places[i * 2 + 1], width, height, 0, corner);
    });
    return { units: this.snapshots.units, corners: this.corners };
  }
}
