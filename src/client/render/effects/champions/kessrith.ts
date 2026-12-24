import type { ZoneView } from '../../../game/snapshots.ts';
import type { UnitActor } from '../../units/views.ts';
import { dust } from '../bursts.ts';
import { type EffectKit, type EffectScript, rand } from '../kit.ts';
import { EMBER } from '../looks.ts';
import type { Rgba } from '../particles.ts';
import { FLAME, flame } from '../shapes.ts';

const SHADE: Rgba = [0.05, 0.04, 0.1, 0.62];
const MOON: Rgba = [0.9, 0.75, 2.3, 1];

function puffs(kit: EffectKit, x: number, y: number, count: number, spread: number, size: number): void {
  for (let i = 0; i < count; i++) {
    kit.emit({
      x: x + rand(-spread, spread),
      y: rand(0.2, 1.4),
      z: -y + rand(-spread, spread),
      vx: rand(-1.6, 1.6),
      vy: rand(0.3, 1.6),
      vz: rand(-1.6, 1.6),
      life: rand(0.5, 1.1),
      from: size * 0.4,
      to: size * rand(0.9, 1.4),
      color: SHADE,
      drag: 3,
      shape: 1,
    });
  }
}

/** W: the flame goes out with a hiss, and a thread of smoke is all that is left. */
function snuff(kit: EffectKit, actor: UnitActor): void {
  const { x, y } = actor.view;
  const lamp = actor.model.socket('lamp', kit.spot);
  puffs(kit, x, y, 20, 0.7, 1.3);
  kit.wave(x, y, 2, 0.4, [0.7, 0.5, 1.6, 0.8]);
  for (let i = 0; i < 12; i++) {
    kit.emit({
      x: lamp.x,
      y: lamp.y,
      z: lamp.z,
      vx: rand(-2.5, 2.5),
      vy: rand(1, 4),
      vz: rand(-2.5, 2.5),
      life: rand(0.25, 0.6),
      from: 0.09,
      to: 0.02,
      color: EMBER,
      gravity: 6,
      drag: 2,
      glow: 1,
    });
  }
}

/** R: all light in the circle is drawn into the lamp, then it is dark. */
function lightsOut(kit: EffectKit, actor: UnitActor, x: number, y: number, radius: number): void {
  kit.wave(x, y, radius * 1.02, 0.6, MOON);
  for (let i = 0; i < 60; i++) {
    const angle = rand(0, Math.PI * 2);
    const reach = radius * Math.sqrt(rand(0.2, 1));
    const life = rand(0.3, 0.55);
    kit.emit({
      x: x + Math.cos(angle) * reach,
      y: rand(0.2, 1.6),
      z: -y + Math.sin(angle) * reach,
      vx: (-Math.cos(angle) * reach) / life,
      vz: (-Math.sin(angle) * reach) / life,
      vy: 1.2,
      life,
      from: 0.16,
      to: 0.03,
      color: i % 3 ? EMBER : MOON,
      shape: 2,
      glow: 1,
    });
  }
  kit.shake(0.2, actor.id, x, y);
}

/** The dark itself, for `areas.ts`. The black spot ends at the border of the rules. */
export function spreadDark(kit: EffectKit, zone: ZoneView, dt: number): void {
  const { id, x, y, radius, remaining } = zone;
  const strength = Math.min(1, remaining * 1.6) * 0.8;
  kit.decals.add(8, x, y, radius * 1.18, radius * 1.18, 0, [0.012, 0.01, 0.045, strength], 0, id % 17);
  kit.decals.add(8, x, y, radius, radius, 0, [0.012, 0.01, 0.045, strength * 0.6], 0, id % 13);
  for (let due = dt * 26; due > 0; due--) {
    if (due < 1 && Math.random() > due) break;
    const angle = rand(0, Math.PI * 2);
    const reach = radius * Math.sqrt(rand(0.35, 0.96));
    kit.emit({
      x: x + Math.cos(angle) * reach,
      y: rand(0.1, 0.5),
      z: -y + Math.sin(angle) * reach,
      vx: -Math.sin(angle) * 1.2,
      vy: rand(0.1, 0.5),
      vz: Math.cos(angle) * 1.2,
      life: rand(0.8, 1.5),
      from: 0.7,
      to: rand(1.4, 2.2),
      color: [0.04, 0.035, 0.1, 0.42],
      shape: 1,
    });
  }
  // Now and then a pair of eyes opens in the dark.
  if (Math.random() > dt * 3.5) return;
  const angle = rand(0, Math.PI * 2);
  const reach = radius * Math.sqrt(rand(0.1, 0.8));
  const height = rand(0.5, 1.1);
  for (const side of [-0.13, 0.13]) {
    kit.emit({
      x: x + Math.cos(angle) * reach + side,
      y: height,
      z: -y + Math.sin(angle) * reach,
      life: rand(0.5, 0.6),
      from: 0.16,
      to: 0.13,
      color: [2.4, 1.3, 0.4, 1],
      fade: [2.4, 1.3, 0.4, 0.6],
      glow: 1,
    });
  }
}

export const kessrithEffects: EffectScript = {
  casts: {
    'kessrith.lunge': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      dust(kit, x, y, 9, -dirX, -dirY, 0.4);
      for (let i = 0; i < 6; i++) flame(kit, x + rand(-0.4, 0.4), y + rand(-0.4, 0.4), 0.8);
      actor.swing = 0.34;
    },
    'kessrith.snuff': snuff,
    'kessrith.worry': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      const { range, width } = actor.def.abilities.E!.values;
      kit.strip(x, y, dirX, dirY, range[0], width[0], 0.28, [2, 1.1, 0.5, 0.75]);
      dust(kit, x + dirX * range[0] * 0.7, y + dirY * range[0] * 0.7, 7, -dirX, -dirY, 0.4);
    },
  },
  bursts: {
    'kessrith.lights_out': (kit, actor, { x, y, radius }) => lightsOut(kit, actor, x, y, radius),
  },
  frame: (kit, actor, dt) => {
    const { view, model, speed } = actor;
    if (view.stance === 1) {
      if (Math.random() < dt * 14) puffs(kit, view.x, view.y, 1, 0.4, 0.8);
      return;
    }
    if (view.stance === 2 && Math.random() < dt * 40) {
      dust(kit, view.x, view.y, 1, Math.cos(view.facing), Math.sin(view.facing), 0.6);
    }
    actor.swing -= dt;
    const { x, y, z } = model.socket('lamp', kit.spot);
    // The lamp has to be seen from afar, he is as black as the night around him.
    const beat = 1 + 0.12 * Math.sin(kit.time * 13 + actor.id) + 0.08 * Math.sin(kit.time * 29);
    kit.emit({
      x,
      y,
      z,
      life: 0.05,
      from: 2.3 * beat,
      to: 2.3 * beat,
      color: [1.5, 0.55, 0.14, 0.75],
      glow: 1,
    });
    kit.decals.add(2, view.x, view.y, 2.4 * beat, 2.4 * beat, 0, [0.62, 0.25, 0.07, 0.6]);
    if (actor.swing > 0) kit.trails.feed(actor.id, kit.spot, EMBER, 0.75);
    // Fire trails behind the cage, more of it the faster the hound runs.
    if (Math.random() > dt * (3 + speed * 2.6)) return;
    kit.emit({
      x: x + rand(-0.12, 0.12),
      y: y + 0.1,
      z: z + rand(-0.12, 0.12),
      vx: rand(-0.3, 0.3),
      vy: rand(0.8, 1.6),
      vz: rand(-0.3, 0.3),
      life: rand(0.25, 0.5),
      from: rand(0.3, 0.5),
      to: 0.06,
      color: FLAME,
      fade: [1.1, 0.12, 0.03, 0],
      shape: 6,
      glow: 1,
    });
  },
};
