import type { Scene } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import { ACTION, FLAG } from '../../../worker/protocol.ts';
import type { SnapshotBuffer } from '../../game/snapshots.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { Numbers } from '../overlay/numbers.ts';
import type { UnitActor, UnitActors } from '../units/views.ts';
import { viewer } from '../viewer.ts';
import type { Land } from '../world/land.ts';
import { Areas } from './areas.ts';
import { Bubbles } from './bubbles.ts';
import { depart, dust, impact, sparkle } from './bursts.ts';
import { brannochEffects } from './champions/brannoch.ts';
import { junoEffects } from './champions/juno.ts';
import { kessrithEffects } from './champions/kessrith.ts';
import { lampEffects, oonaEffects } from './champions/oona.ts';
import { vesperaEffects } from './champions/vespera.ts';
import { ysoldeEffects } from './champions/ysolde.ts';
import { Decals } from './decals.ts';
import { gearEffects, gearFrame } from './gear.ts';
import { type DamageEvent, EffectKit, type EffectScript, rand } from './kit.ts';
import { DAYLIGHT, GOLD, NIGHTLIGHT } from './looks.ts';
import { showMoment } from './moments.ts';
import { Particles } from './particles.ts';
import { Pings } from './pings.ts';
import { drawSigns } from './signs.ts';
import { Stands } from './stands.ts';
import { Streaks } from './streaks.ts';
import { ShotTraces } from './traces.ts';
import { Trails } from './trails.ts';
import { Warnings } from './warnings.ts';
import { wildBursts } from './wild.ts';

const scripts: Record<string, EffectScript> = {
  juno: junoEffects,
  brannoch: brannochEffects,
  ysolde: ysoldeEffects,
  kessrith: kessrithEffects,
  vespera: vesperaEffects,
  oona: oonaEffects,
  'oona.lamp': lampEffects,
};
const commonBursts = { ...gearEffects.bursts, ...wildBursts };
const scriptOf = ({ def }: UnitActor): EffectScript | undefined => scripts[def.look ?? def.id];

/** Turns events and snapshots into particles, traces, ground marks, gates, numbers and camera shake. */
export class EffectDirector {
  readonly decals: Decals;
  readonly numbers = new Numbers();
  readonly kit: EffectKit;
  shakeScale = 1;
  /** Red edge of the screen after a hit, 0 to 1. */
  hurt = 0;
  private readonly particles = new Particles();
  private readonly streaks = new Streaks();
  private readonly trails = new Trails();
  private readonly shots = new ShotTraces();
  private readonly bubbles = new Bubbles();
  private readonly areas = new Areas();
  private readonly warnings = new Warnings();
  private readonly pings = new Pings();
  private readonly stands: Stands;
  private readonly actors: UnitActors;

  constructor(scene: Scene, overlay: Scene, assets: Assets, actors: UnitActors, rig: CameraRig, land: Land) {
    this.decals = new Decals((x, y) => land.floorAt(x, y));
    this.actors = actors;
    this.kit = new EffectKit(this.particles, this.decals, this.streaks, this.trails, actors, (amount) =>
      rig.shake(amount * this.shakeScale),
    );
    this.stands = new Stands(scene, assets);
    const { decals, particles, streaks, trails, bubbles } = this;
    scene.add(decals.mesh, particles.mesh, streaks.mesh, trails.mesh, bubbles.mesh);
    overlay.add(this.numbers.mesh, this.pings.signs.mesh);
  }

  set player(id: number) {
    this.kit.player = id;
  }

  onEvent(event: SimEvent): void {
    const { kit, actors } = this;
    switch (event.type) {
      case 'attackLaunch': {
        const actor = actors.get(event.unit);
        if (!actor) return;
        actor.model.release('attack');
        if (actor.def.kind === 'structure') this.towerShot(actor);
        else scriptOf(actor)?.attack?.(kit, actor);
        break;
      }
      case 'taunt':
        actors.get(event.unit)?.model.gesture('taunt');
        break;
      case 'castStart':
        this.warnings.start(event);
        break;
      case 'castRelease': {
        const actor = actors.get(event.unit);
        if (!actor) return;
        actor.model.release(event.slot);
        const cast = gearEffects.casts[event.ability] ?? scriptOf(actor)?.casts?.[event.ability];
        cast?.(kit, actor, event);
        break;
      }
      case 'burst': {
        // The victim of a crash carries the effect of whoever pushed it.
        const actor = actors.get(event.unit);
        if (!actor) return;
        const own = scripts[event.visual.split('.')[0]]?.bursts;
        (commonBursts[event.visual] ?? own?.[event.visual])?.(kit, actor, event);
        break;
      }
      case 'damage':
        this.onDamage(event);
        break;
      case 'heal': {
        const actor = actors.get(event.target);
        if (actor && event.amount >= 1) {
          this.numbers.show(actor.view.x, actor.def.height, actor.view.y, event.amount, 'heal');
        }
        break;
      }
      case 'death': {
        const actor = actors.get(event.unit);
        const color = actor?.view.team === 1 ? NIGHTLIGHT : GOLD;
        // Towers have their own way to go.
        if (actor?.def.kind === 'structure') return;
        const small = actor?.def.kind === 'minion' || actor?.def.kind === 'ward';
        kit.wave(event.x, event.y, small ? 1 : 2, 0.4, [color[0], color[1], color[2], small ? 0.5 : 0.9]);
        depart(kit, event.x, event.y, small ? 7 : 26, color);
        break;
      }
      case 'dash':
        dust(kit, event.fromX, event.fromY, 12, event.fromX - event.toX, event.fromY - event.toY);
        break;
      case 'blink':
        for (const [x, y] of [
          [event.fromX, event.fromY],
          [event.toX, event.toY],
        ]) {
          kit.wave(x, y, 1.8, 0.35, GOLD);
          sparkle(kit, x, y);
        }
        break;
      case 'levelUp':
        this.levelUp(event.unit);
        break;
      case 'gold':
        if (event.unit === kit.player) this.coins(event);
        break;
      case 'ping':
        this.pings.add(kit, event);
        break;
      case 'fallen':
      case 'relit':
      case 'news':
        showMoment(kit, actors, event);
        break;
    }
  }

  private levelUp(unit: number): void {
    const actor = this.actors.get(unit);
    if (!actor) return;
    const { x, y } = actor.view;
    this.kit.wave(x, y, 2.6, 0.6, DAYLIGHT);
    depart(this.kit, x, y, 24, DAYLIGHT);
  }

  /** What the player earned, over the one it came from. */
  private coins({ x, y, amount }: Extract<SimEvent, { type: 'gold' }>): void {
    this.numbers.show(x, 1.9, y, amount, 'gold');
    for (let i = 0; i < 5; i++) {
      this.kit.emit({
        x,
        y: 0.8,
        z: -y,
        vx: rand(-1.6, 1.6),
        vy: rand(2.5, 4.5),
        vz: rand(-1.6, 1.6),
        life: rand(0.4, 0.6),
        from: 0.13,
        to: 0.07,
        color: GOLD,
        gravity: 13,
        glow: 1,
      });
    }
  }

  private towerShot(actor: UnitActor): void {
    const { x, y, z } = actor.model.socket('muzzle', this.kit.spot);
    const color = actor.view.team === 0 ? DAYLIGHT : NIGHTLIGHT;
    this.kit.emit({ x, y, z, life: 0.2, from: 4, to: 2, color, shape: 4, glow: 1 });
    this.kit.emit({
      x,
      y,
      z,
      life: 0.3,
      from: 2,
      to: 5,
      color: [color[0] * 0.3, color[1] * 0.3, color[2] * 0.3, 0.6],
      glow: 1,
    });
  }

  /** Mark where the player clicked. */
  click(x: number, y: number, attack: boolean): void {
    this.kit.mark({
      shape: 4,
      x,
      y,
      radius: attack ? 1 : 0.8,
      life: 0.42,
      color: attack ? [2, 0.5, 0.3, 1] : [1.8, 1.4, 0.7, 1],
    });
  }

  private onDamage(event: DamageEvent): void {
    const { kit } = this;
    const actor = this.actors.get(event.target);
    const { kind, height } = actor?.def ?? { kind: 'minion', height: 2 };
    const heavy = Math.min(2.2, 0.65 + event.amount / 170);
    if (actor) {
      // The harder the hit, the brighter the flash. Small pricks must not bleach a figure for good.
      const share = event.amount / Math.max(1, actor.view.maxHealth);
      const flash = kind === 'structure' ? 0.12 : Math.min(1, 0.3 + share * 4);
      const { lights } = actor.model;
      lights.flash.value = Math.max(lights.flash.value, flash);
      actor.model.hit(event.dirX, event.dirY, heavy);
    }
    const mine = event.target === kit.player;
    if (mine || event.source === kit.player) {
      const style = event.crit ? 'crit' : mine ? 'taken' : event.damageType;
      this.numbers.show(event.x + rand(-0.3, 0.3), Math.min(height, 3.4) + 0.2, event.y, event.amount, style);
    }
    if (mine) {
      const share = event.amount / Math.max(1, actor?.view.maxHealth ?? 600);
      kit.shake(Math.min(0.2, share * 0.9), event.target, event.x, event.y);
      this.hurt = Math.min(1, this.hurt + share * 1.6);
    }
    impact(kit, event, heavy, kind === 'training');
  }

  update(state: SnapshotBuffer, dt: number, time: number, width: number, height: number): void {
    const { kit, streaks } = this;
    kit.time = time;
    this.hurt = Math.max(0, this.hurt - dt * 1.7);
    this.decals.begin();
    streaks.begin();
    this.bubbles.begin(time);
    this.shots.update(state, kit, streaks, dt);
    this.stands.update(state, kit, dt);
    // Areas first: the dark of the hound must not cover the rings under champions.
    this.areas.update(kit, state.zones, state.zoneCount, dt);
    this.markUnits(dt, time);
    this.shelter(state);
    this.pings.update(kit, width, height);
    kit.drawMarks(dt);
    this.trails.update(dt);
    streaks.end();
    this.bubbles.end();
    this.particles.update(time);
    this.numbers.update(time, width, height);
  }

  /** Call after everything else has added its ground marks. */
  finish(): void {
    this.decals.end();
  }

  private markUnits(dt: number, time: number): void {
    for (const actor of this.actors.actors.values()) {
      const { view, def, model } = actor;
      if (!model.root.visible || !actor.seen || (view.flags & FLAG.alive) === 0) continue;
      if (dt > 0) scriptOf(actor)?.frame?.(this.kit, actor, dt);
      if (def.kind === 'structure') {
        this.tower(actor);
        continue;
      }
      const strong = this.actors.hovered === actor.id;
      if (def.kind === 'champion' || strong) {
        const color =
          view.team !== viewer.team
            ? ([1.6, 0.3, 0.2, strong ? 1 : 0.55] as const)
            : actor.id === this.kit.player
              ? ([0.7, 1.3, 0.6, 0.75] as const)
              : ([0.4, 0.8, 1.4, 0.6] as const);
        this.decals.ring(view.x, view.y, def.radius * 1.12, color, strong ? 0.07 : 0.04, 0.1);
      }
      if (view.action === ACTION.cast) {
        this.warnings.draw(this.kit, actor);
        if (dt > 0) gearFrame(this.kit, actor, dt);
      }
      if (dt > 0) drawSigns(this.kit, actor, dt);
      if (view.shield > 1) this.shell(actor);
      if (view.flags & FLAG.stunned) this.dizzy(actor, time);
      if (view.flags & FLAG.rooted)
        this.decals.ring(view.x, view.y, def.radius * 1.5, [1.4, 1.1, 0.4, 0.9], 0.08);
      if (view.flags & FLAG.slowed)
        this.decals.ring(view.x, view.y, def.radius * 1.35, [0.5, 0.8, 1.6, 0.7], 0.05);
    }
  }

  /** The more a shield holds, the brighter its shell. */
  private shell({ view, def, floor }: UnitActor): void {
    const power = Math.min(1, 0.45 + view.shield / Math.max(1, view.maxHealth));
    const height = def.height * 1.12;
    this.bubbles.add(view.x, view.y, floor + view.lift, def.radius * 1.9, height, [1.5, 1.7, 2.1, power]);
  }

  private shelter({ zones, zoneCount }: SnapshotBuffer): void {
    for (let i = 0; i < zoneCount; i++) {
      const { visual, x, y, radius, remaining } = zones[i];
      if (visual !== 'item.umbrella') continue;
      this.bubbles.add(x, y, 0, radius, radius * 0.95, [2, 1.6, 0.9, Math.min(0.8, remaining * 2)]);
    }
  }

  /** Three small stars circle over the head. */
  private dizzy(actor: UnitActor, time: number): void {
    const { view, def } = actor;
    for (let i = 0; i < 3; i++) {
      const angle = time * 6 + (i / 3) * Math.PI * 2;
      this.kit.emit({
        x: view.x + Math.cos(angle) * 0.55,
        y: def.height + 0.1 + view.lift,
        z: -view.y + Math.sin(angle) * 0.55,
        life: 0.09,
        from: 0.5,
        to: 0.2,
        color: DAYLIGHT,
        shape: 4,
        glow: 1,
      });
    }
  }

  /** The orb gathers light before a shot and shows whom it means. */
  private tower(actor: UnitActor): void {
    const { view, model } = actor;
    const color = view.team === 0 ? DAYLIGHT : NIGHTLIGHT;
    const { x, y, z } = model.socket('muzzle', this.kit.spot);
    const charge = view.action === ACTION.attack ? view.progress : 0;
    const dim: readonly [number, number, number, number] = [
      color[0] * (0.25 + charge * 0.5),
      color[1] * (0.25 + charge * 0.5),
      color[2] * (0.25 + charge * 0.5),
      0.8,
    ];
    this.kit.emit({
      x,
      y,
      z,
      life: 0.05,
      from: 2.6 + charge * 1.6,
      to: 2.6 + charge * 1.6,
      color: dim,
      glow: 1,
    });
    const target = view.target ? this.actors.get(view.target) : undefined;
    if (!target?.seen || target.def.kind !== 'champion') return;
    const mine = target.id === this.kit.player;
    this.streaks.add(x, y, z, target.view.x, 1.2, -target.view.y, mine ? 0.2 : 0.12, [
      2.4,
      0.5,
      0.3,
      mine ? 0.8 : 0.45,
    ]);
    if (mine) this.decals.ring(target.view.x, target.view.y, 1.3, [2, 0.4, 0.25, 0.9], 0.07);
    if (view.team !== viewer.team)
      this.decals.ring(view.x, view.y, view.range + actor.def.radius, [1.6, 0.35, 0.2, 0.5], 0.05, 0.05);
  }
}
