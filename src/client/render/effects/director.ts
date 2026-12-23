import type { Scene } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import { ABILITY_SLOTS, ACTION, FLAG } from '../../../worker/protocol.ts';
import type { SnapshotBuffer, ZoneView } from '../../game/snapshots.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { Numbers } from '../overlay/numbers.ts';
import type { UnitActor, UnitActors } from '../units/views.ts';
import { viewer } from '../viewer.ts';
import { depart, dust, impact, sparkle } from './bursts.ts';
import { brannochEffects } from './champions/brannoch.ts';
import { junoEffects } from './champions/juno.ts';
import { Decals } from './decals.ts';
import { Gates } from './gates.ts';
import { type DamageEvent, EffectKit, type EffectScript, rand } from './kit.ts';
import { DAYLIGHT, GOLD, NIGHTLIGHT } from './looks.ts';
import { Particles } from './particles.ts';
import { Streaks } from './streaks.ts';
import { ShotTraces } from './traces.ts';
import { Trails } from './trails.ts';

const scripts: Record<string, EffectScript> = { juno: junoEffects, brannoch: brannochEffects };
const scriptOf = ({ def }: UnitActor): EffectScript | undefined => scripts[def.look ?? def.id];

/** Turns events and snapshots into particles, traces, ground marks, gates, numbers and camera shake. */
export class EffectDirector {
  readonly decals = new Decals();
  readonly numbers = new Numbers();
  readonly kit: EffectKit;
  shakeScale = 1;
  /** Red edge of the screen after a hit, 0 to 1. */
  hurt = 0;
  private readonly particles = new Particles();
  private readonly streaks = new Streaks();
  private readonly trails = new Trails();
  private readonly shots = new ShotTraces();
  private readonly gates: Gates;
  private readonly actors: UnitActors;

  constructor(scene: Scene, overlay: Scene, assets: Assets, actors: UnitActors, rig: CameraRig) {
    this.actors = actors;
    this.kit = new EffectKit(this.particles, this.decals, this.trails, actors, (amount) =>
      rig.shake(amount * this.shakeScale),
    );
    this.gates = new Gates(scene, assets);
    scene.add(this.decals.mesh, this.particles.mesh, this.streaks.mesh, this.trails.mesh);
    overlay.add(this.numbers.mesh);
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
      case 'castRelease': {
        const actor = actors.get(event.unit);
        if (!actor) return;
        actor.model.release(event.slot);
        scriptOf(actor)?.casts?.[event.ability]?.(kit, actor, event);
        break;
      }
      case 'burst': {
        // The victim of a crash carries the effect of whoever pushed it.
        const actor = actors.get(event.unit);
        if (actor) scripts[event.visual.split('.')[0]]?.bursts?.[event.visual]?.(kit, actor, event);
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
        const small = actor?.def.kind === 'minion';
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
        if (event.unit === kit.player) this.levelUp(event.unit);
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
    this.shots.update(state, kit, streaks, dt);
    this.gates.update(state, kit, dt);
    this.markUnits(dt, time);
    this.markZones(state.zones, state.zoneCount);
    kit.drawMarks();
    this.trails.update(dt);
    streaks.end();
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
      if (view.action === ACTION.cast) this.warn(actor);
      if (view.flags & FLAG.stunned) this.dizzy(actor, time);
      if (view.flags & FLAG.rooted)
        this.decals.ring(view.x, view.y, def.radius * 1.5, [1.4, 1.1, 0.4, 0.9], 0.08);
      if (view.flags & FLAG.slowed)
        this.decals.ring(view.x, view.y, def.radius * 1.35, [0.5, 0.8, 1.6, 0.7], 0.05);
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

  /** Shows where an ability with a long wind-up will land. */
  private warn(actor: UnitActor): void {
    const { view, def } = actor;
    const ability = def.abilities[ABILITY_SLOTS[view.castSlot]];
    if (!ability || ability.windup < 0.4 || ability.targeting.shape !== 'line') return;
    const { values } = ability;
    const length = values[ability.targeting.range][0];
    const width = values[ability.targeting.width][0];
    const color =
      view.team === viewer.team ? ([1.6, 1.2, 0.5, 0.5] as const) : ([1.8, 0.3, 0.2, 0.75] as const);
    const dirX = Math.cos(view.facing);
    const dirY = Math.sin(view.facing);
    this.decals.line(view.x, view.y, dirX, dirY, length, width, color, view.progress);
    const { x, y, z } = actor.model.socket('muzzle', this.kit.spot);
    const angle = rand(0, Math.PI * 2);
    const reach = rand(0.7, 1.4);
    this.kit.emit({
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      z: z + rand(-0.6, 0.6),
      vx: -Math.cos(angle) * reach * 5,
      vy: -Math.sin(angle) * reach * 5,
      life: 0.2,
      from: 0.09,
      to: 0.03,
      color: GOLD,
      shape: 2,
      glow: 1,
    });
    this.kit.emit({ x, y, z, life: 0.06, from: 0.4 + view.progress * 1.3, to: 0.3, color: GOLD, glow: 1 });
  }

  private markZones(zones: readonly ZoneView[], count: number): void {
    for (let i = 0; i < count; i++) {
      const { x, y, radius, remaining } = zones[i];
      this.decals.ring(x, y, radius, [1.3, 1.1, 0.8, Math.min(0.85, remaining * 1.5)], 0.06, 0.1);
    }
  }
}
