import { STANCE } from '../../../../content/champions/okko/abilities.ts';
import { readMark } from '../../../../sim/core/marks.ts';
import type { UnitActor } from '../../units/views.ts';
import { debris, dust, muzzleFlash } from '../bursts.ts';
import { type BurstEvent, type EffectKit, type EffectScript, rand } from '../kit.ts';
import type { Rgba } from '../particles.ts';
import { ringOf } from '../shapes.ts';

/** Iron straight from the fire. */
export const HOT: Rgba = [3, 1.15, 0.28, 1];
const STEAM: Rgba = [0.96, 0.95, 0.93, 0.42];
const STEEL: Rgba = [0.4, 0.46, 0.54, 1];

function puff(kit: EffectKit, x: number, y: number, z: number, size: number, up = 1): void {
  kit.emit({
    x: x + rand(-0.06, 0.06),
    y,
    z: z + rand(-0.06, 0.06),
    vx: rand(-0.3, 0.3),
    vy: rand(1.4, 2.4) * up,
    vz: rand(-0.3, 0.3),
    life: rand(0.6, 1.1),
    from: 0.16 * size,
    to: rand(0.6, 1) * size,
    color: STEAM,
    drag: 1.4,
    shape: 1,
  });
}

/** Steam that is pressed out along the ground, up to the border of the rules. */
function hiss(kit: EffectKit, x: number, y: number, radius: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = ((i + rand(-0.4, 0.4)) / count) * Math.PI * 2;
    const push = radius * 3.2 * rand(0.55, 1);
    kit.emit({
      x: x + Math.cos(angle) * 0.5,
      y: rand(0.3, 1),
      z: -y + Math.sin(angle) * 0.5,
      vx: Math.cos(angle) * push,
      vy: rand(0, 0.8),
      vz: Math.sin(angle) * push,
      life: rand(0.45, 0.8),
      from: 0.5,
      to: rand(1.3, 2.1),
      color: STEAM,
      drag: 3.2,
      shape: 1,
    });
  }
}

function vent(kit: EffectKit, actor: UnitActor, { x, y, radius }: BurstEvent): void {
  hiss(kit, x, y, radius, 34);
  kit.wave(x, y, radius * 1.05, 0.35, [1.7, 1.6, 1.5, 0.9]);
  ringOf(kit, x, y, radius, 14, HOT);
  kit.shake(0.12, actor.id, x, y);
}

/** Rivets that still glow in the armor. With the last one the plate gives way. */
export function drawRivets(kit: EffectKit, { view, def, floor }: UnitActor): void {
  const count = readMark(view.marks, 'rivets');
  for (let i = 0; i < count; i++) {
    const angle = view.facing + (i - (count - 1) / 2) * 0.62;
    const beat = 0.3 + 0.05 * Math.sin(kit.time * 9 + i);
    kit.emit({
      x: view.x + Math.cos(angle) * def.radius * 0.95,
      y: floor + view.lift + def.height * (0.5 + 0.09 * (i % 2)),
      z: -(view.y + Math.sin(angle) * def.radius * 0.95),
      life: 0.045,
      from: beat,
      to: beat,
      color: HOT,
      glow: 1,
    });
  }
}

export const okkoEffects: EffectScript = {
  attack: (kit, actor) => {
    const heavy = actor.view.stance === STANCE.launch;
    muzzleFlash(kit, actor, heavy ? 1.15 : 0.55, HOT);
    const { x, y } = actor.view;
    if (heavy) kit.shake(0.05, actor.id, x, y);
    const top = actor.model.socket('stack', kit.spot);
    puff(kit, top.x, top.y, top.z, heavy ? 1.3 : 0.8, 1.6);
  },
  casts: {
    'okko.bulkhead': (kit, actor, { x, y, dirX, dirY }) => {
      for (let i = -2; i <= 2; i += 0.5) {
        const [px, py] = [x - dirY * i, y + dirX * i];
        dust(kit, px, py, 2, dirX, dirY, 0.3);
        kit.emit({
          x: px,
          y: rand(0.4, 2),
          z: -py,
          vx: rand(-4, 4),
          vy: rand(1, 5),
          vz: rand(-4, 4),
          life: rand(0.25, 0.5),
          from: 0.11,
          to: 0.02,
          color: HOT,
          gravity: 14,
          shape: 2,
          glow: 1,
        });
      }
      debris(kit, x, y, 6, STEEL, 0.8);
      kit.shake(0.13, actor.id, x, y);
    },
  },
  bursts: {
    'okko.load': (kit, actor, { x, y }) => {
      const { x: mx, y: my, z: mz } = actor.model.socket('muzzle', kit.spot);
      kit.emit({ x: mx, y: my, z: mz, life: 0.3, from: 0.5, to: 1.7, color: HOT, glow: 1 });
      kit.emit({ x: mx, y: my, z: mz, life: 0.2, from: 1.8, to: 0.6, color: HOT, shape: 4, glow: 1 });
      kit.wave(x, y, 1.4, 0.3, HOT);
      hiss(kit, x, y, 1, 7);
    },
    'okko.vent': vent,
    'okko.launch_day': (kit, actor, event) => {
      vent(kit, actor, event);
      kit.wave(event.x, event.y, event.radius * 1.4, 0.55, HOT);
      const { x, y, z } = actor.model.socket('stack', kit.spot);
      for (let i = 0; i < 12; i++) puff(kit, x, y + i * 0.05, z, rand(1, 1.8), rand(1.5, 3.4));
    },
  },
  frame: (kit, actor, dt) => {
    // The boiler tells how much pressure it has: from a lazy cloud to a plume.
    const { view, model } = actor;
    const press = view.stance === STANCE.launch ? 1.6 : view.resource;
    if (Math.random() < dt * (1.2 + press * 15)) {
      const { x, y, z } = model.socket('stack', kit.spot);
      puff(kit, x, y, z, 0.55 + press * 0.55, 0.8 + press * 0.8);
    }
    if (view.stance !== STANCE.launch) return;
    const { x, y, z } = model.socket('muzzle', kit.spot);
    kit.emit({ x, y, z, life: 0.05, from: 0.95, to: 0.95, color: [1.6, 0.6, 0.15, 0.8], glow: 1 });
    if (Math.random() < dt * 20) {
      kit.emit({
        x,
        y,
        z,
        vx: rand(-1, 1),
        vy: rand(0, 2),
        vz: rand(-1, 1),
        life: 0.35,
        from: 0.08,
        to: 0.02,
        color: HOT,
        gravity: 7,
        shape: 2,
        glow: 1,
      });
    }
  },
};
