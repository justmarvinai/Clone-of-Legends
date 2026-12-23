import { Vector3 } from 'three';
import type { SimEvent } from '../../../sim/core/events.ts';
import type { UnitActor } from '../units/views.ts';
import { EMBER, fallbackLook, GOLD, INCENSE, SHOT_HEIGHT, shotLooks } from './looks.ts';
import type { Particles } from './particles.ts';

/** Composed particle effects. Each function fires once and needs no further care. */

const spot = new Vector3();

export const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function muzzleFlash(particles: Particles, actor: UnitActor, strength: number): void {
  const { x, y, z } = actor.model.muzzle(spot);
  const { facing } = actor.view;
  const dx = Math.cos(facing);
  const dz = -Math.sin(facing);
  particles.emit({
    x,
    y,
    z,
    life: 0.09,
    from: 1.5 * strength,
    to: 0.7 * strength,
    color: GOLD,
    glow: 1,
  });
  for (let i = 0; i < 7 * strength; i++) {
    const push = rand(5, 14) * strength;
    particles.emit({
      x,
      y,
      z,
      vx: dx * push + rand(-2, 2),
      vy: rand(-0.5, 2.5),
      vz: dz * push + rand(-2, 2),
      life: rand(0.12, 0.28),
      from: 0.09,
      to: 0.03,
      color: GOLD,
      fade: EMBER,
      drag: 5,
      shape: 2,
      glow: 1,
    });
  }
  for (let i = 0; i < 3 * strength; i++) {
    const push = rand(1, 3.5);
    particles.emit({
      x,
      y,
      z,
      vx: dx * push,
      vy: rand(0.4, 1),
      vz: dz * push,
      life: rand(0.5, 0.9),
      from: 0.25,
      to: rand(0.8, 1.2) * strength,
      color: [INCENSE[0], INCENSE[1], INCENSE[2], 0.4],
      drag: 3,
      shape: 1,
    });
  }
}

export function impact(
  particles: Particles,
  event: Extract<SimEvent, { type: 'damage' }>,
  heavy: number,
  straw: boolean,
): void {
  const x = event.x - event.dirX * 0.35;
  const z = -(event.y - event.dirY * 0.35);
  const y = SHOT_HEIGHT * 0.9;
  const color = (shotLooks[event.visual] ?? fallbackLook).color;
  particles.emit({ x, y, z, life: 0.12, from: 0.9 * heavy, to: 1.7 * heavy, color, glow: 1 });
  for (let i = 0; i < 6 * heavy; i++) {
    particles.emit({
      x,
      y,
      z,
      vx: event.dirX * rand(1, 7) + rand(-4, 4),
      vy: rand(0.5, 5),
      vz: -event.dirY * rand(1, 7) + rand(-4, 4),
      life: rand(0.18, 0.4),
      from: 0.08,
      to: 0.02,
      color: [1, 0.9, 0.6, 1],
      fade: color,
      gravity: 12,
      drag: 2,
      shape: 2,
      glow: 1,
    });
  }
  if (straw) strawBurst(particles, x, y, z, Math.round(5 * heavy), event.dirX, event.dirY, 1);
}

export function strawBurst(
  particles: Particles,
  x: number,
  y: number,
  z: number,
  count: number,
  dirX: number,
  dirY: number,
  force: number,
): void {
  for (let i = 0; i < count; i++) {
    const tone = rand(0.75, 1.1);
    particles.emit({
      x: x + rand(-0.3, 0.3),
      y: y + rand(-0.4, 0.6),
      z: z + rand(-0.3, 0.3),
      vx: (dirX * rand(0, 5) + rand(-3, 3)) * force,
      vy: rand(1.5, 5.5) * force,
      vz: (-dirY * rand(0, 5) + rand(-3, 3)) * force,
      life: rand(0.5, 1),
      from: 0.07,
      to: 0.06,
      color: [0.86 * tone, 0.66 * tone, 0.26 * tone, 1],
      gravity: 10,
      drag: 2.2,
      shape: 3,
    });
  }
}

export function dust(
  particles: Particles,
  x: number,
  y: number,
  count: number,
  dirX: number,
  dirY: number,
): void {
  const length = Math.hypot(dirX, dirY) || 1;
  for (let i = 0; i < count; i++) {
    particles.emit({
      x: x + rand(-0.4, 0.4),
      y: 0.2,
      z: -y + rand(-0.4, 0.4),
      vx: (dirX / length) * rand(0, 3) + rand(-1.5, 1.5),
      vy: rand(0.3, 1.2),
      vz: (-dirY / length) * rand(0, 3) + rand(-1.5, 1.5),
      life: rand(0.35, 0.7),
      from: 0.3,
      to: rand(0.8, 1.3),
      color: [0.72, 0.6, 0.45, 0.45],
      drag: 3,
      shape: 1,
    });
  }
}

/** The cloud covers exactly the circle that hides units. */
export function fillWithSmoke(
  particles: Particles,
  x: number,
  y: number,
  radius: number,
  duration: number,
): void {
  const puffs = 60;
  for (let i = 0; i < puffs; i++) {
    const share = Math.sqrt((i + 0.5) / puffs);
    const angle = i * 2.39996;
    const size = rand(2.3, 3.2);
    const reach = Math.max(0, radius - size * 0.2) * share;
    const tone = rand(0.82, 1.02);
    particles.emit({
      x: x + Math.cos(angle) * reach * 0.6,
      y: rand(0.2, 0.9),
      z: -y + Math.sin(angle) * reach * 0.6,
      vx: Math.cos(angle) * reach * 0.4 * 2.5,
      vz: Math.sin(angle) * reach * 0.4 * 2.5,
      drag: 2.5,
      life: duration + rand(-0.1, 0.35),
      from: size * 0.6,
      to: size,
      color: [0.86 * tone, 0.82 * tone, 0.76 * tone, 0.8],
      fade: [0.78 * tone, 0.74 * tone, 0.72 * tone, 0.42],
      shape: 1,
    });
  }
}

/** Sparks that mark both ends of a blink. */
export function sparkle(particles: Particles, x: number, y: number): void {
  for (let i = 0; i < 18; i++) {
    const angle = rand(0, Math.PI * 2);
    particles.emit({
      x: x + Math.cos(angle) * 0.6,
      y: rand(0.2, 2.4),
      z: -y + Math.sin(angle) * 0.6,
      vy: rand(1, 4),
      life: rand(0.25, 0.5),
      from: 0.12,
      to: 0.03,
      color: [1, 0.9, 0.6, 1],
      fade: EMBER,
      shape: 2,
      glow: 1,
      drag: 2,
    });
  }
}

/** Lights that rise from a fallen champion. */
export function depart(particles: Particles, x: number, y: number): void {
  for (let i = 0; i < 22; i++) {
    particles.emit({
      x: x + rand(-0.4, 0.4),
      y: rand(0.3, 2),
      z: -y + rand(-0.4, 0.4),
      vy: rand(1, 3.5),
      life: rand(0.7, 1.4),
      from: 0.3,
      to: 0.05,
      color: GOLD,
      glow: 1,
      drag: 1,
    });
  }
}
