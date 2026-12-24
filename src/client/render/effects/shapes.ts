import { type EffectKit, rand } from './kit.ts';
import type { Rgba } from './particles.ts';

/** Small particle shapes that several effects are put together from. */

export const FLAME: Rgba = [2.3, 0.72, 0.1, 0.9];
const FLAME_END: Rgba = [1.1, 0.12, 0.03, 0];
const SMOKE: Rgba = [0.2, 0.17, 0.17, 0.32];

/** One tongue of fire with a little smoke above it. */
export function flame(kit: EffectKit, x: number, y: number, size = 1, color: Rgba = FLAME): void {
  const fade: Rgba = color === FLAME ? FLAME_END : [color[0] * 0.3, color[1] * 0.2, color[2] * 0.4, 0];
  const life = rand(0.28, 0.5);
  kit.emit({
    x,
    y: 0.5 * size,
    z: -y,
    vx: rand(-0.3, 0.3),
    vy: rand(0.9, 1.9) * size,
    vz: rand(-0.3, 0.3),
    life,
    from: rand(0.75, 1.15) * size,
    to: 0.25 * size,
    color,
    fade,
    shape: 6,
    glow: 1,
  });
  if (Math.random() < 0.12) {
    kit.emit({
      x,
      y: 0.9 * size,
      z: -y,
      vy: rand(0.6, 1.2),
      life: rand(0.6, 1.1),
      from: 0.3,
      to: rand(0.8, 1.2) * size,
      color: SMOKE,
      shape: 1,
    });
  }
}

/** Light that rises out of the ground, thinner with every moment. */
export function column(
  kit: EffectKit,
  x: number,
  y: number,
  radius: number,
  height: number,
  life: number,
  color: Rgba,
): void {
  kit.run(life, (age) => {
    const left = 1 - age;
    const power = left * left;
    const rays = 7;
    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2 + age * 1.8;
      const px = x + Math.cos(angle) * radius * (0.35 + 0.65 * left);
      const pz = -y + Math.sin(angle) * radius * (0.35 + 0.65 * left);
      const top = height * (0.5 + 0.5 * Math.min(1, age * 5)) * (0.75 + 0.25 * Math.sin(i * 2.4));
      kit.streaks.add(px, top, pz, px, 0.05, pz, radius * 0.7 * left, [
        color[0] * power * 0.4,
        color[1] * power * 0.4,
        color[2] * power * 0.4,
        power,
      ]);
    }
    const light = power * 0.35;
    kit.decals.add(2, x, y, radius * 2, radius * 2, 0, [
      color[0] * light,
      color[1] * light,
      color[2] * light,
      light,
    ]);
  });
}

/** Points of light that rise from a round area. `rate` is their number per second. */
export function motes(
  kit: EffectKit,
  x: number,
  y: number,
  radius: number,
  rate: number,
  dt: number,
  color: Rgba,
  speed = 1,
): void {
  for (let due = rate * dt; due > 0; due--) {
    if (due < 1 && Math.random() > due) return;
    const angle = rand(0, Math.PI * 2);
    const reach = Math.sqrt(Math.random()) * radius;
    kit.emit({
      x: x + Math.cos(angle) * reach,
      y: rand(0.05, 0.4),
      z: -y + Math.sin(angle) * reach,
      vy: rand(0.6, 1.5) * speed,
      life: rand(0.6, 1.2),
      from: 0.1,
      to: 0.02,
      color,
      fade: [color[0] * 0.6, color[1] * 0.4, color[2] * 0.4, 0],
      glow: 1,
    });
  }
}

/** Sparks or splinters that fly outward along the ground up to the given distance. */
export function ringOf(
  kit: EffectKit,
  x: number,
  y: number,
  reach: number,
  count: number,
  color: Rgba,
  shape: 2 | 3 | 5 = 2,
): void {
  for (let i = 0; i < count; i++) {
    const angle = ((i + rand(-0.3, 0.3)) / count) * Math.PI * 2;
    // With this drag a particle comes to rest after a quarter of its speed.
    const push = reach * 4 * rand(0.75, 1);
    kit.emit({
      x: x + Math.cos(angle) * 0.4,
      y: rand(0.25, 0.8),
      z: -y + Math.sin(angle) * 0.4,
      vx: Math.cos(angle) * push,
      vy: shape === 2 ? rand(0, 1) : rand(1, 3),
      vz: Math.sin(angle) * push,
      life: rand(0.3, 0.55),
      from: shape === 2 ? 0.12 : rand(0.1, 0.2),
      to: 0.03,
      color,
      drag: 4,
      gravity: shape === 2 ? 1 : 9,
      shape,
      glow: shape === 2 ? 1 : 0,
    });
  }
}
