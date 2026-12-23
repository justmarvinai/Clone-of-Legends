import { content } from '../../content/index.ts';
import type { Command, TrainingCommand } from '../../sim/core/commands.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { ABILITY_SLOTS, FLAG, type FromWorker, type ToWorker } from '../../worker/protocol.ts';
import { useSettings } from '../app/settings.ts';
import { Mixer } from '../audio/mixer.ts';
import { Controls } from '../input/controls.ts';
import { drawAim } from '../render/aiming.ts';
import { CameraRig } from '../render/camera.ts';
import { EffectDirector } from '../render/effects/director.ts';
import { Bars } from '../render/overlay/bars.ts';
import { Stage } from '../render/stage.ts';
import { UnitActors } from '../render/units/views.ts';
import { buildYard, windTime } from '../render/yard.ts';
import { text } from '../ui/text.ts';
import { DamageMeter, useHud } from './hud.ts';
import { Meter } from './meter.ts';
import { SnapshotBuffer } from './snapshots.ts';

const HUD_INTERVAL = 33;
const PERF_INTERVAL = 500;

export interface SessionOptions {
  map: string;
  champion: string;
  level: number;
  seed: number;
}

/** One running match on the client: connects worker, picture, sound, input and interface. */
export class Session {
  readonly meter = new Meter();
  private readonly stage: Stage;
  private readonly rig: CameraRig;
  private readonly actors: UnitActors;
  private readonly effects: EffectDirector;
  private readonly bars = new Bars();
  private readonly mixer = new Mixer();
  private readonly controls: Controls;
  private readonly snapshots = new SnapshotBuffer();
  private readonly damage = new DamageMeter();
  private readonly worker: Worker;
  private readonly abort = new AbortController();
  private readonly cursor = { x: 0, y: 0 };
  private readonly probe = { x: 0, y: 0 };
  private readonly canvas: HTMLCanvasElement;
  private player = 0;
  private seq = 0;
  private raf = 0;
  private lastFrame = 0;
  private lastHud = 0;
  private lastPerf = 0;
  private clock = 0;
  private paused = false;
  private disposed = false;
  private readonly wasReady = new Map<string, boolean>();

  constructor(canvas: HTMLCanvasElement, options: SessionOptions) {
    this.canvas = canvas;
    const map = content.maps.find(({ id }) => id === options.map)!;
    this.stage = new Stage(canvas);
    this.rig = new CameraRig(map.width, map.height);
    this.rig.centerOn(map.start.x, map.start.y);
    this.actors = new UnitActors(this.stage.scene);
    this.effects = new EffectDirector(this.stage.scene, this.actors, this.rig);
    this.stage.scene.add(buildYard(map), this.bars.mesh);
    this.controls = new Controls(canvas, {
      send: (command, at) => this.send(command, at),
      // Computed at the moment of the click. The value of the last frame would miss fast mouse flicks.
      ground: () => {
        this.updateCursor();
        return this.cursor;
      },
      hovered: () => {
        this.updateCursor();
        return this.actors.hovered;
      },
      aimable: (slot) => (this.snapshots.abilities[ABILITY_SLOTS.indexOf(slot)]?.rank ?? 0) > 0,
      mark: (x, y, attack) => this.effects.click(x, y, attack),
      castMode: () => useSettings.getState().castMode,
      action: (type) => this.onAction(type),
      zoom: (steps) => this.rig.zoom(steps),
      drag: (dx, dy) => {
        if (!this.rig.locked) this.rig.drag(dx, dy, this.stage.height);
      },
    });
    this.mixer.start();
    this.applySettings();
    const { signal } = this.abort;
    signal.addEventListener(
      'abort',
      useSettings.subscribe(() => this.applySettings()),
    );
    window.addEventListener('resize', () => this.resize(), { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.pause(true), { signal });
    this.resize();

    this.worker = new Worker(new URL('../../worker/main.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data);
    this.post({ type: 'start', ...options });
    void this.begin();
  }

  private async begin(): Promise<void> {
    await this.stage.warmUp(this.rig);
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
    this.stage.dispose();
    useHud.setState({ ready: false, paused: false, perf: null, abilities: [] });
  }

  private post(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }

  private send(command: Command, at: number): void {
    this.seq++;
    this.meter.input(this.seq, at);
    this.post({ type: 'command', seq: this.seq, command });
  }

  train(command: TrainingCommand): void {
    this.post({ type: 'train', command });
  }

  pause(on: boolean): void {
    if (this.paused === on) return;
    this.paused = on;
    this.controls.enabled = !on;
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
    const { cameraLocked, volume, shake } = useSettings.getState();
    this.rig.locked = cameraLocked;
    this.effects.shakeScale = shake;
    this.mixer.setVolume(volume);
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    const width = Math.max(1, clientWidth || window.innerWidth);
    const height = Math.max(1, clientHeight || window.innerHeight);
    this.stage.resize(width, height);
    this.rig.resize(width, height);
  }

  private receive(message: FromWorker): void {
    if (message.type === 'ready') {
      this.player = message.player;
      this.effects.player = message.player;
      this.mixer.player = message.player;
      return;
    }
    this.snapshots.push(message, performance.now());
    this.meter.tick(message.cost);
    this.post({ type: 'recycle', buffer: message.buffer }, [message.buffer]);
  }

  private onEvent(event: SimEvent): void {
    this.effects.onEvent(event);
    this.mixer.onEvent(event, (id) => this.actors.get(id)?.view);
    if (event.type === 'damage' && event.source === this.player) {
      this.damage.add(this.snapshots.simTime, event.amount);
      this.damage.lastHit = event.amount;
    } else if (event.type === 'castRejected' && event.unit === this.player) {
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
    windTime.value = this.clock;

    this.controls.update(started);
    if (this.snapshots.sample(started, (event) => this.onEvent(event))) this.draw(this.paused ? 0 : dt);
    this.meter.shown(this.snapshots.shownAck, performance.now());
    this.meter.frame(interval, performance.now() - started);
    this.publish(now);
  }

  private draw(dt: number): void {
    const { stage, rig, snapshots, controls, effects, actors } = this;
    const { width, height } = stage;
    const hero = snapshots.units.get(this.player);
    if (controls.centering && hero) rig.centerOn(hero.x, hero.y);
    rig.update(dt, hero, controls.scroll, width, height);
    actors.update(snapshots.units, dt, this.clock);
    this.updateCursor();
    if (hero) {
      this.mixer.ear.x = hero.x;
      this.mixer.ear.y = hero.y;
    }
    effects.update(snapshots, dt, this.clock, width, height);
    if (hero && hero.flags & FLAG.alive) {
      const rank = (slot: (typeof ABILITY_SLOTS)[number]) =>
        snapshots.abilities[ABILITY_SLOTS.indexOf(slot)].rank;
      const { previewSlot } = useHud.getState();
      drawAim(effects.decals, hero, content.units[hero.def], rank, controls.aim, previewSlot, this.cursor);
    }
    effects.finish();
    this.bars.update(actors.actors, this.player, width, height);
    stage.render(rig);
  }

  /** Ground point and enemy under the mouse. Units are tested at several heights, as they stand upright. */
  private updateCursor(): void {
    const { rig, stage, probe, actors, controls } = this;
    const { pointerX, pointerY } = controls.scroll;
    rig.pick(pointerX, pointerY, stage.width, stage.height, 0, this.cursor);
    let best = 0;
    let bestGap = Infinity;
    for (const actor of actors.actors.values()) {
      const { view, def, model } = actor;
      if (view.team === 0 || !(view.flags & FLAG.alive) || !model.root.visible) continue;
      for (const share of [0.05, 0.35, 0.65, 0.95]) {
        rig.pick(pointerX, pointerY, stage.width, stage.height, def.height * share, probe);
        const gap = Math.hypot(probe.x - view.x, probe.y - view.y) - def.radius;
        if (gap < 0.35 && gap < bestGap) {
          bestGap = gap;
          best = actor.id;
        }
      }
    }
    actors.hovered = best;
    const cursor = controls.aim ? 'aim' : best ? 'attack' : 'point';
    if (this.canvas.dataset.cursor !== cursor) this.canvas.dataset.cursor = cursor;
  }

  private publish(now: number): void {
    if (now - this.lastHud >= HUD_INTERVAL) {
      this.lastHud = now;
      this.publishHud();
    }
    if (now - this.lastPerf >= PERF_INTERVAL) {
      this.lastPerf = now;
      const { calls, triangles } = this.stage.renderer.info.render;
      useHud.setState({ perf: this.meter.report(calls, triangles) });
    }
  }

  private publishHud(): void {
    const hero = this.snapshots.units.get(this.player);
    if (!hero) return;
    for (const { slot, rank, remaining } of this.snapshots.abilities) {
      const ready = rank > 0 && remaining <= 0;
      if (ready && this.wasReady.get(slot) === false) this.mixer.play('ready', 0.22);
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
  describeMachine(): Record<string, string> {
    const { renderer, width, height } = this.stage;
    return {
      build: __BUILD__,
      gpu: this.stage.gpuName(),
      picture: `${width}x${height} at pixel ratio ${renderer.getPixelRatio()}`,
      cores: String(navigator.hardwareConcurrency),
      browser: navigator.userAgent,
    };
  }
}
