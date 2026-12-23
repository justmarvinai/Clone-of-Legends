import type { Object3D, Vector3 } from 'three';
import type { UnitView } from '../../../worker/protocol.ts';
import type { UnitMaterial } from './parts.ts';

export interface UnitModel {
  readonly root: Object3D;
  readonly material: UnitMaterial;
  /** `speed` is the measured ground speed in units per second. */
  update(view: UnitView, speed: number, dt: number, time: number): void;
  /** World position where shots leave the weapon. */
  muzzle(out: Vector3): Vector3;
  /** Reacts to a hit coming from this direction (world space, simulation axes). */
  hit(dirX: number, dirY: number, strength: number): void;
  /** Weapon kick after an attack or a shot-like cast. */
  fire(strength: number): void;
}
