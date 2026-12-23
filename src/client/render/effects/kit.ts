import { Vector3 } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import type { UnitActor, UnitActors } from '../units/views.ts';
import type { Decals } from './decals.ts';
import type { Particle, Particles, Rgba } from './particles.ts';
import type { Trails } from './trails.ts';

/** Mark on the ground that changes over its life by itself. */
export interface Mark {
  shape: 2 | 3 | 4 | 7 | 8 | 9;
  x: number;
  y: number;
  radius: number;
  life: number;
  color: Rgba;
  /** Direction and opening angle, for cones. */
  angle?: number;
  spread?: number;
}

interface LivingMark extends Mark {
  born: number;
  seed: number;
}

export const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Tools that effect scripts work with. */
export class EffectKit {
  readonly particles: Particles;
  readonly decals: Decals;
  readonly trails: Trails;
  readonly actors: UnitActors;
  readonly spot = new Vector3();
  player = 0;
  time = 0;
  private readonly marks: LivingMark[] = [];
  private readonly shakeCamera: (amount: number) => void;

  constructor(
    particles: Particles,
    decals: Decals,
    trails: Trails,
    actors: UnitActors,
    shakeCamera: (amount: number) => void,
  ) {
    this.particles = particles;
    this.decals = decals;
    this.trails = trails;
    this.actors = actors;
    this.shakeCamera = shakeCamera;
  }

  emit(particle: Particle): void {
    this.particles.emit(particle);
  }

  mark(mark: Mark): void {
    this.marks.push({ ...mark, born: this.time, seed: Math.random() * 40 });
  }

  /** Expanding ring. */
  wave(x: number, y: number, radius: number, life: number, color: Rgba): void {
    this.mark({ shape: 3, x, y, radius, life, color });
  }

  /** Dark burnt or damp spot that fades slowly. */
  stain(x: number, y: number, radius: number, life = 3, color: Rgba = [0.05, 0.035, 0.03, 0.55]): void {
    this.mark({ shape: 8, x, y, radius, life, color });
  }

  cracks(x: number, y: number, radius: number, life = 2.6): void {
    this.mark({ shape: 9, x, y, radius, life, color: [0.05, 0.035, 0.03, 0.85] });
  }

  /** Shakes the camera when the player causes or feels it, a little when it happens close by. */
  shake(amount: number, unit: number, x: number, y: number): void {
    if (unit === this.player) {
      this.shakeCamera(amount);
      return;
    }
    const hero = this.actors.get(this.player)?.view;
    if (!hero) return;
    const near = 1 - Math.hypot(x - hero.x, y - hero.y) / 9;
    if (near > 0) this.shakeCamera(amount * near * 0.7);
  }

  drawMarks(): void {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const { shape, x, y, radius, life, color, angle = 0, spread = 0, born, seed } = this.marks[i];
      const age = Math.max(0, (this.time - born) / life);
      if (age >= 1) {
        this.marks.splice(i, 1);
        continue;
      }
      // Stains stay for a while and then go quickly, waves run from the first moment.
      const slow = shape >= 8 ? Math.max(0, age * 1.6 - 0.6) : age;
      if (shape === 7) this.decals.cone(x, y, Math.cos(angle), Math.sin(angle), radius, spread, color, age);
      else this.decals.add(shape, x, y, radius, radius, angle, color, slow, seed);
    }
  }
}

export type CastEvent = Extract<SimEvent, { type: 'castRelease' }>;
export type BurstEvent = Extract<SimEvent, { type: 'burst' }>;
export type DamageEvent = Extract<SimEvent, { type: 'damage' }>;

/** What a champion adds to the common effects. */
export interface EffectScript {
  /** By id of the ability, when it is released. */
  casts?: Record<string, (kit: EffectKit, actor: UnitActor, event: CastEvent) => void>;
  /** By visual name of the burst. */
  bursts?: Record<string, (kit: EffectKit, actor: UnitActor, event: BurstEvent) => void>;
  attack?: (kit: EffectKit, actor: UnitActor) => void;
  /** Runs every frame while the champion is visible and alive. */
  frame?: (kit: EffectKit, actor: UnitActor, dt: number) => void;
}
