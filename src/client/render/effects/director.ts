import { type Scene, Vector3 } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import { ACTION, FLAG } from '../../../worker/protocol.ts';
import type { SnapshotBuffer, ZoneView } from '../../game/snapshots.ts';
import type { CameraRig } from '../camera.ts';
import { Numbers } from '../overlay/numbers.ts';
import type { UnitActor, UnitActors } from '../units/views.ts';
import { depart, dust, fillWithSmoke, impact, muzzleFlash, rand, sparkle, strawBurst } from './bursts.ts';
import { Decals } from './decals.ts';
import { GOLD, VIOLET } from './looks.ts';
import { Particles } from './particles.ts';
import { ShotTraces } from './traces.ts';

interface Wave {
  x: number;
  y: number;
  radius: number;
  born: number;
  life: number;
  color: readonly [number, number, number, number];
  shape: 3 | 4;
}

/** Turns events and snapshots into particles, traces, ground marks, numbers and camera shake. */
export class EffectDirector {
  readonly decals = new Decals();
  readonly numbers = new Numbers();
  private readonly particles = new Particles();
  private readonly shots = new ShotTraces(this.particles, this.decals);
  private readonly waves: Wave[] = [];
  private readonly actors: UnitActors;
  private readonly rig: CameraRig;
  private readonly spot = new Vector3();
  private time = 0;
  private incense = 0;
  player = 0;
  shakeScale = 1;

  constructor(scene: Scene, actors: UnitActors, rig: CameraRig) {
    this.actors = actors;
    this.rig = rig;
    scene.add(this.decals.mesh, this.particles.mesh, this.shots.streaks.mesh, this.numbers.mesh);
  }

  onEvent(event: SimEvent): void {
    switch (event.type) {
      case 'attackLaunch': {
        const actor = this.actors.get(event.unit);
        if (!actor) return;
        actor.model.fire(1);
        if (actor.def.attack?.projectileSpeed) muzzleFlash(this.particles, actor, 0.8);
        break;
      }
      case 'castRelease':
        this.onCast(event);
        break;
      case 'damage':
        this.onDamage(event);
        break;
      case 'heal': {
        const actor = this.actors.get(event.target);
        if (actor && event.amount >= 1) {
          this.numbers.show(actor.view.x, actor.def.height, actor.view.y, event.amount, 'heal');
        }
        break;
      }
      case 'death':
        this.onDeath(event.unit, event.x, event.y);
        break;
      case 'dash':
        dust(this.particles, event.fromX, event.fromY, 12, event.fromX - event.toX, event.fromY - event.toY);
        break;
      case 'blink':
        for (const [x, y] of [
          [event.fromX, event.fromY],
          [event.toX, event.toY],
        ]) {
          this.wave(x, y, 1.7, 0.35, [1, 0.9, 0.62, 1]);
          sparkle(this.particles, x, y);
        }
        break;
      case 'zone':
        this.wave(event.x, event.y, event.radius * 1.15, 0.5, [0.95, 0.88, 0.75, 0.8]);
        fillWithSmoke(this.particles, event.x, event.y, event.radius, event.duration);
        break;
    }
  }

  /** Mark where the player clicked. */
  click(x: number, y: number, attack: boolean): void {
    this.waves.push({
      x,
      y,
      radius: attack ? 1 : 0.8,
      born: this.time,
      life: 0.42,
      color: attack ? [1, 0.36, 0.24, 1] : [1, 0.86, 0.5, 1],
      shape: 4,
    });
  }

  private wave(x: number, y: number, radius: number, life: number, color: Wave['color']): void {
    this.waves.push({ x, y, radius, born: this.time, life, color, shape: 3 });
  }

  private onCast(event: Extract<SimEvent, { type: 'castRelease' }>): void {
    const actor = this.actors.get(event.unit);
    if (!actor) return;
    const { x, y } = actor.view;
    switch (event.ability) {
      case 'juno.ricochet':
        actor.model.fire(1.4);
        muzzleFlash(this.particles, actor, 1.4);
        break;
      case 'juno.recoil':
        actor.model.fire(2);
        muzzleFlash(this.particles, actor, 2.2);
        this.wave(x + event.dirX, y + event.dirY, 2.6, 0.32, [1, 0.62, 0.26, 0.9]);
        if (event.unit === this.player) this.rig.shake(0.12 * this.shakeScale);
        break;
      case 'juno.canonize':
        actor.model.fire(3);
        muzzleFlash(this.particles, actor, 3.2);
        this.wave(x, y, 5, 0.5, [1, 0.8, 0.45, 1]);
        dust(this.particles, x, y, 16, -event.dirX, -event.dirY);
        if (event.unit === this.player) this.rig.shake(0.38 * this.shakeScale);
        break;
      case 'juno.censer':
        actor.model.fire(0.5);
        break;
      case 'straw.bolt': {
        const { x: mx, y: my, z: mz } = actor.model.muzzle(this.spot);
        this.particles.emit({ x: mx, y: my, z: mz, life: 0.18, from: 1.8, to: 0.4, color: VIOLET, glow: 1 });
        break;
      }
    }
  }

  private onDamage(event: Extract<SimEvent, { type: 'damage' }>): void {
    const actor = this.actors.get(event.target);
    const heavy = Math.min(2.4, 0.7 + event.amount / 160);
    if (actor) {
      actor.model.material.flash.value = 1;
      actor.model.hit(event.dirX, event.dirY, heavy);
    }
    const height = actor?.def.height ?? 2;
    const mine = event.target === this.player;
    if (mine || event.source === this.player) {
      const style = event.crit ? 'crit' : mine ? 'taken' : event.damageType;
      this.numbers.show(event.x + rand(-0.3, 0.3), height + 0.2, event.y, event.amount, style);
    }
    if (mine) this.rig.shake(Math.min(0.2, event.amount / 700) * this.shakeScale);
    impact(this.particles, event, heavy, actor?.def.kind === 'training');
  }

  private onDeath(id: number, x: number, y: number): void {
    const actor = this.actors.get(id);
    this.wave(x, y, 1.8, 0.4, [1, 0.8, 0.5, 0.8]);
    if (actor?.def.kind === 'training') {
      strawBurst(this.particles, x, actor.def.height * 0.5, -y, 26, 0, 0, 1.25);
    } else depart(this.particles, x, y);
  }

  update(state: SnapshotBuffer, dt: number, time: number, width: number, height: number): void {
    this.time = time;
    this.decals.begin();
    this.shots.update(state, dt);
    this.markUnits();
    this.markZones(state.zones, state.zoneCount);
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i];
      const age = (time - wave.born) / wave.life;
      if (age >= 1) this.waves.splice(i, 1);
      else
        this.decals.add(
          wave.shape,
          wave.x,
          wave.y,
          wave.radius,
          wave.radius,
          0,
          wave.color,
          Math.max(0, age),
        );
    }
    this.incenseTrail(dt);
    this.particles.update(time);
    this.numbers.update(time, width, height);
  }

  /** Call after everything else has added its ground marks. */
  finish(): void {
    this.decals.end();
  }

  private markUnits(): void {
    for (const actor of this.actors.actors.values()) {
      const { view, def, model } = actor;
      if (!model.root.visible || (view.flags & FLAG.alive) === 0) continue;
      const enemy = view.team !== 0;
      const strong = this.actors.hovered === actor.id;
      const color = enemy
        ? ([1, 0.25, 0.16, strong ? 1 : 0.5] as const)
        : actor.id === this.player
          ? ([0.55, 0.95, 0.5, 0.75] as const)
          : ([0.35, 0.68, 1, 0.6] as const);
      this.decals.ring(view.x, view.y, def.radius * 1.12, color, strong ? 0.07 : 0.04, 0.1);
      if (view.action === ACTION.cast) this.warn(actor);
      if (view.flags & (FLAG.stunned | FLAG.rooted)) {
        this.decals.ring(view.x, view.y, def.radius * 1.5, [1, 0.9, 0.4, 0.9], 0.08);
      }
    }
  }

  /** Shows the path of shots with a long wind-up while they charge. */
  private warn(actor: UnitActor): void {
    const { view, def } = actor;
    const slot = (['Q', 'W', 'E', 'R', 'D', 'F'] as const)[view.castSlot];
    const ability = def.abilities[slot];
    if (!ability || ability.windup < 0.4 || ability.targeting.shape !== 'line') return;
    const { values } = ability;
    const length = values[ability.targeting.range][0];
    const width = values[ability.targeting.width][0];
    const color = view.team === 0 ? ([1, 0.8, 0.4, 0.55] as const) : ([1, 0.24, 0.16, 0.75] as const);
    const dirX = Math.cos(view.facing);
    const dirY = Math.sin(view.facing);
    this.decals.line(view.x, view.y, dirX, dirY, length, width, color, view.progress);
    if (actor.id === this.player || view.team === 0) {
      const { x, y, z } = actor.model.muzzle(this.spot);
      const angle = rand(0, Math.PI * 2);
      const reach = rand(0.7, 1.4);
      this.particles.emit({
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
      this.particles.emit({
        x,
        y,
        z,
        life: 0.06,
        from: 0.4 + view.progress * 1.3,
        to: 0.3,
        color: GOLD,
        glow: 1,
      });
    }
  }

  private markZones(zones: readonly ZoneView[], count: number): void {
    for (let i = 0; i < count; i++) {
      const { x, y, radius, remaining } = zones[i];
      this.decals.ring(x, y, radius, [0.98, 0.9, 0.72, Math.min(0.85, remaining * 1.5)], 0.06, 0.12);
    }
  }

  /** Thin smoke from the censer on her rifle, thicker the longer she stands still. */
  private incenseTrail(dt: number): void {
    const actor = this.actors.get(this.player);
    if (!actor?.model.root.visible || actor.def.id !== 'juno' || !(actor.view.flags & FLAG.alive)) return;
    this.incense += dt * (5 + actor.view.resource * 14);
    while (this.incense >= 1) {
      this.incense -= 1;
      const { x, y, z } = actor.model.muzzle(this.spot);
      const lit = actor.view.resource;
      this.particles.emit({
        x,
        y,
        z,
        vx: rand(-0.15, 0.15),
        vy: rand(0.6, 1.1),
        vz: rand(-0.15, 0.15),
        life: rand(0.7, 1.2),
        from: 0.12,
        to: 0.45,
        color: [0.85 + lit * 0.15, 0.8 - lit * 0.05, 0.72 - lit * 0.3, 0.3],
        shape: 1,
        glow: lit * 0.5,
      });
    }
  }
}
