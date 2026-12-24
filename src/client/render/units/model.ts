import type { Object3D, Vector3 } from 'three';
import type { Slot } from '../../../sim/core/constants.ts';
import type { UnitView } from '../../../worker/protocol.ts';

/** Numbers that change the look of one figure, shared with its shader. */
export interface UnitLights {
  /** 0 to 1, whitens the whole figure for a moment after a hit. */
  flash: { value: number };
  /** Strength of the red rim while hovered. */
  hover: { value: number };
  /** 1 solid, 0 dissolved. */
  fade: { value: number };
  /** Strength of everything that glows by itself. 0 is a lamp that has gone out. */
  power?: { value: number };
}

export interface UnitModel {
  readonly root: Object3D;
  readonly lights: UnitLights;
  /** `speed` is the measured ground speed in units per second. */
  update(view: UnitView, speed: number, dt: number, time: number): void;
  /** World position of a named spot, the middle of the body when there is no such spot. */
  socket(name: string, out: Vector3): Vector3;
  /** Reacts to a hit coming from this direction (world space, simulation axes). */
  hit(dirX: number, dirY: number, strength: number): void;
  /** The wind-up of an attack or ability is over, the blow happens now. */
  release(action: Slot | 'attack'): void;
  /** Plays a clip that no wind-up announces. */
  play(clip: string): void;
  gesture(clip: string): void;
  /** Forgets the last life before the figure is used for another unit. */
  reset(): void;
}
