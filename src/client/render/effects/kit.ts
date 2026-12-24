import { Vector3 } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import type { ProjectileView } from '../../game/snapshots.ts';
import type { UnitActor, UnitActors } from '../units/views.ts';
import type { Decals } from './decals.ts';
import type { Particle, Particles, Rgba } from './particles.ts';
import type { Pieces } from './pieces.ts';
import type { Streaks } from './streaks.ts';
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

interface Course {
  draw: (age: number, dt: number) => void;
  born: number;
  life: number;
}

export const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Tools that effect scripts work with. */
export class EffectKit {
  readonly particles: Particles;
  readonly decals: Decals;
  readonly streaks: Streaks;
  readonly trails: Trails;
  readonly pieces: Pieces;
  readonly actors: UnitActors;
  readonly spot = new Vector3();
  player = 0;
  time = 0;
  private readonly courses: Course[] = [];
  private readonly later: { at: number; action: () => void }[] = [];
  private readonly marks: LivingMark[] = [];
  private readonly shakeCamera: (amount: number) => void;

  constructor(
    particles: Particles,
    decals: Decals,
    streaks: Streaks,
    trails: Trails,
    pieces: Pieces,
    actors: UnitActors,
    shakeCamera: (amount: number) => void,
  ) {
    this.particles = particles;
    this.decals = decals;
    this.streaks = streaks;
    this.trails = trails;
    this.pieces = pieces;
    this.actors = actors;
    this.shakeCamera = shakeCamera;
  }

  emit(particle: Particle): void {
    this.particles.emit(particle);
  }

  /** Something that goes on for a while. `draw` runs every frame, `age` goes from 0 to 1. */
  run(life: number, draw: Course['draw']): void {
    this.courses.push({ life, draw, born: this.time });
  }

  /** Runs once, some time later. */
  after(delay: number, action: () => void): void {
    this.later.push({ at: this.time + delay, action });
  }

  mark(mark: Mark): void {
    this.marks.push({ ...mark, born: this.time, seed: Math.random() * 40 });
  }

  /** Expanding ring. */
  wave(x: number, y: number, radius: number, life: number, color: Rgba): void {
    this.mark({ shape: 3, x, y, radius, life, color });
  }

  /** Rectangle on the ground that starts at (x, y) and fades: the exact area of a thrust or a cut. */
  strip(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    length: number,
    width: number,
    life: number,
    color: Rgba,
  ): void {
    this.run(life, (age) => {
      const left = (1 - age) ** 2;
      const half = length / 2;
      const { decals } = this;
      decals.box(x + dirX * half, y + dirY * half, dirX, dirY, length, width, [
        color[0],
        color[1],
        color[2],
        color[3] * left,
      ]);
    });
  }

  /** Dark burnt or damp spot that fades slowly. */
  stain(x: number, y: number, radius: number, life = 3, color: Rgba = [0.05, 0.035, 0.03, 0.55]): void {
    this.mark({ shape: 8, x, y, radius, life, color });
  }

  cracks(x: number, y: number, radius: number, life = 2.6): void {
    this.mark({ shape: 9, x, y, radius, life, color: [0.05, 0.035, 0.03, 0.85] });
  }

  /** Shakes the camera when the player causes or feels it, a little when it happens close by. */
  shake(amount: number, unit: number, x: number, y: number, reach = 9): void {
    if (unit === this.player) {
      this.shakeCamera(amount);
      return;
    }
    const hero = this.actors.get(this.player)?.view;
    if (!hero) return;
    const near = 1 - Math.hypot(x - hero.x, y - hero.y) / reach;
    if (near > 0) this.shakeCamera(amount * near * 0.7);
  }

  drawMarks(dt: number): void {
    for (let i = this.later.length - 1; i >= 0; i--) {
      if (this.time >= this.later[i].at) this.later.splice(i, 1)[0].action();
    }
    for (let i = this.courses.length - 1; i >= 0; i--) {
      const { born, life, draw } = this.courses[i];
      const age = (this.time - born) / life;
      if (age >= 1) this.courses.splice(i, 1);
      else draw(Math.max(0, age), dt);
    }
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

/** The champion closest to a place, for effects that hang on whoever was struck there. */
export function championAt(kit: EffectKit, x: number, y: number, team: number, reach = 3): UnitActor | null {
  let best: UnitActor | null = null;
  let bestGap = reach;
  for (const actor of kit.actors.actors.values()) {
    if (actor.def.kind !== 'champion' && actor.def.kind !== 'training') continue;
    if (!actor.seen || actor.view.team === team) continue;
    const gap = Math.hypot(actor.view.x - x, actor.view.y - y);
    if (gap >= bestGap) continue;
    best = actor;
    bestGap = gap;
  }
  return best;
}

export type CastEvent = Extract<SimEvent, { type: 'castRelease' }>;
export type BurstEvent = Extract<SimEvent, { type: 'burst' }>;
export type DamageEvent = Extract<SimEvent, { type: 'damage' }>;

/** A shot that is more than a trace of light. */
export interface DrawnShot {
  draw: (kit: EffectKit, shot: ProjectileView, dt: number) => void;
  /** Runs once, where the shot was seen last. */
  end?: (kit: EffectKit, shot: ProjectileView) => void;
}

/** What a champion adds to the common effects. */
export interface EffectScript {
  /** By id of the ability, when it is released. */
  casts?: Record<string, (kit: EffectKit, actor: UnitActor, event: CastEvent) => void>;
  /** By visual name of the burst. */
  bursts?: Record<string, (kit: EffectKit, actor: UnitActor, event: BurstEvent) => void>;
  /** By visual name of the projectile. */
  shots?: Record<string, DrawnShot>;
  attack?: (kit: EffectKit, actor: UnitActor) => void;
  /** Runs every frame while the champion is visible and alive. */
  frame?: (kit: EffectKit, actor: UnitActor, dt: number) => void;
}
