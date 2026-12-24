import type { UnitActor } from '../units/views.ts';
import { type DamageEvent, type EffectKit, rand } from './kit.ts';
import { DUST, EMBER, fallbackLook, GOLD, hitLooks, INCENSE, SHOT_HEIGHT, shotLooks } from './looks.ts';
import type { Rgba } from './particles.ts';

/** Composed particle effects that several scripts share. Each fires once and needs no further care. */

export function muzzleFlash(kit: EffectKit, actor: UnitActor, strength: number, color: Rgba = GOLD): void {
  const { x, y, z } = actor.model.socket('muzzle', kit.spot);
  const { facing } = actor.view;
  const dx = Math.cos(facing);
  const dz = -Math.sin(facing);
  const flame: Rgba = [color[0] * 1.8, color[1] * 1.8, color[2] * 1.8, 1];
  kit.emit({ x, y, z, life: 0.09, from: 2.7 * strength, to: 2 * strength, color: flame, shape: 4, glow: 1 });
  // Tongues of fire shoot out of the barrel.
  for (const side of [-0.16, 0, 0.16]) {
    const push = side === 0 ? 17 : 11;
    kit.emit({
      x: x + dx * 0.45 * strength,
      y,
      z: z + dz * 0.45 * strength,
      vx: (dx - dz * side) * push,
      vz: (dz + dx * side) * push,
      life: 0.1,
      from: 0.34 * strength,
      to: 0.1 * strength,
      color: flame,
      drag: 12,
      shape: 2,
      glow: 1,
    });
  }
  kit.emit({
    x,
    y,
    z,
    life: 0.11,
    from: 1.7 * strength,
    to: 0.6 * strength,
    color: [color[0] * 0.5, color[1] * 0.5, color[2] * 0.5, 0.8],
    glow: 1,
  });
  // The flash lights up the ground for a moment.
  kit.mark({
    shape: 2,
    x: x + dx * 0.3,
    y: -(z + dz * 0.3),
    radius: 3.2 * strength,
    life: 0.14,
    color: [color[0] * 0.4, color[1] * 0.4, color[2] * 0.4, 0.7],
  });
  for (let i = 0; i < 8 * strength; i++) {
    const push = rand(5, 15) * strength;
    kit.emit({
      x,
      y,
      z,
      vx: dx * push + rand(-2, 2),
      vy: rand(-0.5, 2.5),
      vz: dz * push + rand(-2, 2),
      life: rand(0.12, 0.3),
      from: 0.08,
      to: 0.02,
      color,
      fade: EMBER,
      drag: 5,
      gravity: 4,
      shape: 2,
      glow: 1,
    });
  }
  for (let i = 0; i < 4 * strength; i++) {
    const push = rand(1, 3.8);
    kit.emit({
      x,
      y,
      z,
      vx: dx * push,
      vy: rand(0.4, 1),
      vz: dz * push,
      life: rand(0.5, 1),
      from: 0.25,
      to: rand(0.8, 1.3) * strength,
      color: [INCENSE[0], INCENSE[1], INCENSE[2], 0.42],
      drag: 3,
      shape: 1,
    });
  }
}

/** Sparks and light where somebody gets hit. */
export function impact(kit: EffectKit, event: DamageEvent, heavy: number, straw: boolean): void {
  const x = event.x - event.dirX * 0.35;
  const z = -(event.y - event.dirY * 0.35);
  const y = SHOT_HEIGHT * 0.92;
  const look = hitLooks[event.visual];
  const color = look?.color ?? (shotLooks[event.visual] ?? fallbackLook).color;
  const light = look?.size ?? 1;
  if (look?.claws) slashes(kit, x, y, z, color, light);
  kit.emit({
    x,
    y,
    z,
    life: 0.11,
    from: 2.2 * heavy * light,
    to: 1.5 * heavy * light,
    color: [color[0] * 1.5, color[1] * 1.5, color[2] * 1.5, 1],
    shape: 4,
    glow: 1,
  });
  kit.emit({
    x,
    y,
    z,
    life: 0.16,
    from: 0.7 * heavy * light,
    to: 1.6 * heavy * light,
    color: [color[0] * 0.4, color[1] * 0.4, color[2] * 0.4, 0.7],
    glow: 1,
  });
  for (let i = 0; i < 7 * heavy * light; i++) {
    kit.emit({
      x,
      y,
      z,
      vx: event.dirX * rand(1, 8) + rand(-4, 4),
      vy: rand(0.5, 5.5),
      vz: -event.dirY * rand(1, 8) + rand(-4, 4),
      life: rand(0.18, 0.42),
      from: 0.075,
      to: 0.02,
      color,
      fade: [color[0] * 0.5, color[1] * 0.3, color[2] * 0.3, 0],
      gravity: 13,
      drag: 2,
      shape: 2,
      glow: 1,
    });
  }
  if (straw) strawBurst(kit, x, y, z, Math.round(5 * heavy), event.dirX, event.dirY);
}

/** Three short cuts of light across the body. */
function slashes(kit: EffectKit, x: number, y: number, z: number, color: Rgba, size: number): void {
  const lean = rand(0, 1) < 0.5 ? -1 : 1;
  for (let i = -1; i <= 1; i++) {
    kit.emit({
      x: x + i * 0.34 * size - lean * 0.5,
      y: y + 0.55,
      z,
      vx: lean * 7,
      vy: -8,
      life: 0.13,
      delay: (i + 1) * 0.02,
      from: 0.16 * size,
      to: 0.04,
      color,
      shape: 2,
      glow: 1,
    });
  }
}

function strawBurst(
  kit: EffectKit,
  x: number,
  y: number,
  z: number,
  count: number,
  dirX: number,
  dirY: number,
): void {
  for (let i = 0; i < count; i++) {
    const tone = rand(0.75, 1.1);
    kit.emit({
      x: x + rand(-0.3, 0.3),
      y: y + rand(-0.4, 0.6),
      z: z + rand(-0.3, 0.3),
      vx: dirX * rand(0, 5) + rand(-3, 3),
      vy: rand(1.5, 5.5),
      vz: -dirY * rand(0, 5) + rand(-3, 3),
      life: rand(0.5, 1),
      from: 0.06,
      to: 0.05,
      color: [0.95 * tone, 0.72 * tone, 0.3 * tone, 1],
      gravity: 10,
      drag: 2.2,
      shape: 3,
    });
  }
}

/** Puffs along the ground, pushed into a direction. */
export function dust(
  kit: EffectKit,
  x: number,
  y: number,
  count: number,
  dirX: number,
  dirY: number,
  spread = 0.4,
): void {
  const length = Math.hypot(dirX, dirY) || 1;
  for (let i = 0; i < count; i++) {
    kit.emit({
      x: x + rand(-spread, spread),
      y: 0.2,
      z: -y + rand(-spread, spread),
      vx: (dirX / length) * rand(0, 3) + rand(-1.5, 1.5),
      vy: rand(0.3, 1.2),
      vz: (-dirY / length) * rand(0, 3) + rand(-1.5, 1.5),
      life: rand(0.4, 0.85),
      from: 0.3,
      to: rand(0.8, 1.4),
      color: DUST,
      drag: 3,
      shape: 1,
    });
  }
}

/** Lumps of earth or wood that jump up and fall back down. */
export function debris(
  kit: EffectKit,
  x: number,
  y: number,
  count: number,
  color: Rgba,
  force = 1,
  splinters = false,
): void {
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const push = rand(1, 4.5) * force;
    const tone = rand(0.7, 1.15);
    kit.emit({
      x: x + Math.cos(angle) * 0.3,
      y: 0.15,
      z: -y - Math.sin(angle) * 0.3,
      vx: Math.cos(angle) * push,
      vy: rand(3, 7) * force,
      vz: -Math.sin(angle) * push,
      life: rand(0.5, 0.95),
      from: splinters ? 0.07 : rand(0.1, 0.24),
      to: splinters ? 0.05 : 0.07,
      color: [color[0] * tone, color[1] * tone, color[2] * tone, 1],
      gravity: 16,
      drag: 0.6,
      shape: splinters ? 3 : 5,
    });
  }
}

/** Sparks that mark both ends of a blink. */
export function sparkle(kit: EffectKit, x: number, y: number, color: Rgba = GOLD): void {
  for (let i = 0; i < 20; i++) {
    const angle = rand(0, Math.PI * 2);
    kit.emit({
      x: x + Math.cos(angle) * 0.6,
      y: rand(0.2, 2.4),
      z: -y + Math.sin(angle) * 0.6,
      vy: rand(1, 4),
      life: rand(0.25, 0.55),
      from: 0.1,
      to: 0.02,
      color,
      fade: [color[0], color[1] * 0.4, color[2] * 0.4, 0],
      shape: 2,
      glow: 1,
      drag: 2,
    });
  }
}

/** Lights that rise from somebody who fell. */
export function depart(kit: EffectKit, x: number, y: number, count: number, color: Rgba): void {
  for (let i = 0; i < count; i++) {
    kit.emit({
      x: x + rand(-0.4, 0.4),
      y: rand(0.2, 1.4),
      z: -y + rand(-0.4, 0.4),
      vx: rand(-0.4, 0.4),
      vy: rand(0.8, 3),
      vz: rand(-0.4, 0.4),
      life: rand(0.6, 1.3),
      from: 0.2,
      to: 0.03,
      color,
      glow: 1,
      drag: 1,
    });
  }
}
