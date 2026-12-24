import { FLAG } from '../../../../worker/protocol.ts';
import type { ProjectileView, ZoneView } from '../../../game/snapshots.ts';
import type { UnitActor } from '../../units/views.ts';
import { viewer } from '../../viewer.ts';
import { debris, dust } from '../bursts.ts';
import { type BurstEvent, type EffectKit, type EffectScript, rand } from '../kit.ts';
import { GOLD } from '../looks.ts';
import type { Rgba } from '../particles.ts';
import { column, motes, ringOf } from '../shapes.ts';

/** The light behind all of his doors. */
export const GHOST: Rgba = [0.55, 2.5, 1.5, 1];
const EARTH: Rgba = [0.34, 0.23, 0.16, 1];
const BONE: Rgba = [0.86, 0.78, 0.6, 1];
/** Stones around the ring. Between them is no room for anybody. */
const TOMBS = 18;
const TOMB_HEIGHT = 2.9;

/** Q: three furrows from the end of the reach back to his feet. The strip is exactly what gets hit. */
function rake(kit: EffectKit, actor: UnitActor, { x, y, dirX, dirY, radius: length }: BurstEvent): void {
  const width = 2.4;
  kit.strip(x, y, dirX, dirY, length, width, 0.5, [0.6, 1.5, 0.95, 0.5]);
  for (const across of [-0.85, 0, 0.85]) {
    const at = (along: number) =>
      [x + dirX * along - dirY * across, y + dirY * along + dirX * across] as const;
    kit.run(0.34, (age, dt) => {
      const tip = length * (1 - age * 0.86);
      const [ax, ay] = at(Math.min(length, tip + 2.4));
      const [bx, by] = at(tip);
      kit.streaks.add(ax, 0.25, -ay, bx, 0.25, -by, 0.55, [GHOST[0], GHOST[1], GHOST[2], 1 - age * 0.5]);
      if (Math.random() < dt * 50) {
        debris(kit, bx, by, 1, EARTH, 0.7);
        dust(kit, bx, by, 1, -dirX, -dirY, 0.2);
      }
    });
    for (let along = 1.4; along < length; along += 1.5) {
      const [px, py] = at(along + rand(-0.2, 0.2));
      kit.cracks(px, py, 0.75, 1.5);
    }
  }
  kit.shake(0.08, actor.id, x, y);
}

/** W: the old guard, two in a row, exactly as wide as the hit. They do not run. They have never run. */
function guard(kit: EffectKit, { x, y, dirX, dirY, radius, id }: ProjectileView, dt: number): void {
  const facing = Math.atan2(dirY, dirX);
  for (let i = 0; i < 6; i++) {
    const across = (i % 2 ? 1 : -1) * radius * 0.5;
    const back = Math.floor(i / 2) * 1.05 + (i % 2) * 0.3;
    const [px, py] = [x - dirX * back - dirY * across, y - dirY * back + dirX * across];
    const step = kit.time * 15 + i * 2 + id;
    kit.pieces.add('footman', px, py, Math.abs(Math.sin(step)) * 0.12, facing + Math.sin(step) * 0.07, {
      pitch: 0.12 + Math.cos(step) * 0.05,
      roll: Math.sin(step) * 0.07,
      scale: 1.12,
    });
    if (Math.random() < dt * 14) dust(kit, px, py, 1, -dirX, -dirY, 0.2);
  }
  kit.decals.box(x - dirX, y - dirY, dirX, dirY, 3, radius * 2, [
    GHOST[0] * 0.4,
    GHOST[1] * 0.4,
    GHOST[2] * 0.4,
    0.4,
  ]);
  motes(kit, x - dirX, y - dirY, radius, 40, dt, GHOST);
}

/** They have done their duty and fall apart. */
function collapse(kit: EffectKit, { x, y, dirX, dirY }: ProjectileView): void {
  for (let i = 0; i < 3; i++) {
    const [px, py] = [x - dirX * i, y - dirY * i];
    debris(kit, px, py, 7, BONE, 0.85);
    motes(kit, px, py, 0.6, 6, 1, GHOST, 1.5);
  }
}

/** R: the stones shoot out of the ground, look inward, and sink again when the time is up. */
export function raiseTombs(kit: EffectKit, { x, y, radius, remaining }: ZoneView): void {
  const life = remaining;
  kit.run(life, (age) => {
    const since = age * life;
    const left = life - since;
    for (let i = 0; i < TOMBS; i++) {
      const angle = (i / TOMBS) * Math.PI * 2;
      const up = Math.min(1, Math.max(0, since - (i % 3) * 0.035) / 0.16, left / 0.3);
      if (up <= 0) continue;
      const loose = Math.sin(i * 45.1);
      kit.pieces.add(
        'tomb',
        x + Math.cos(angle) * radius,
        y + Math.sin(angle) * radius,
        (up - 1) * TOMB_HEIGHT,
        angle + Math.PI + loose * 0.16,
        { roll: loose * 0.07, pitch: loose * 0.05, scale: 1.12 + loose * 0.1 },
      );
    }
  });
}

/** The line that nobody crosses. */
export function guardRing(kit: EffectKit, { x, y, radius, team }: ZoneView, dt: number): void {
  const color = team === viewer.team ? GHOST : ([1.9, 0.5, 0.3, 1] as const);
  const beat = 0.5 + 0.12 * Math.sin(kit.time * 5);
  kit.decals.ring(x, y, radius, [color[0] * beat, color[1] * beat, color[2] * beat, 0.7], 0.22);
  for (let due = dt * 34; due > 0; due--) {
    if (due < 1 && Math.random() > due) break;
    const angle = rand(0, Math.PI * 2);
    motes(kit, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 0.5, 1, 1, GHOST, 1.4);
  }
}

export const dunmarrowEffects: EffectScript = {
  shots: { 'dunmarrow.column': { draw: guard, end: collapse } },
  casts: {
    'dunmarrow.muster': (kit, actor) => {
      const { x, y } = actor.view;
      kit.cracks(x, y, 1.8);
      kit.wave(x, y, 2.2, 0.35, GHOST);
      dust(kit, x, y, 10, 0, 0, 0.8);
      kit.shake(0.1, actor.id, x, y);
    },
  },
  bursts: {
    'dunmarrow.rake': rake,
    'dunmarrow.raise': (kit, _actor, { x, y, radius }) => {
      kit.cracks(x, y, radius, 2);
      debris(kit, x, y, 16, EARTH);
      dust(kit, x, y, 12, 0, 0, 0.8);
      kit.wave(x, y, radius, 0.4, GHOST);
    },
    'dunmarrow.gift': (kit, actor, { x, y }) => {
      column(kit, x, y, 0.5, 3, 0.5, GHOST);
      ringOf(kit, actor.view.x, actor.view.y, 1.4, 12, GHOST);
    },
    'dunmarrow.cave_in': (kit, _actor, { x, y, radius }) => {
      debris(kit, x, y, 22, EARTH, 1.1);
      debris(kit, x, y, 6, BONE, 0.9);
      dust(kit, x, y, 16, 0, 0, 0.9);
      kit.stain(x, y, radius, 3);
    },
    'dunmarrow.open': (kit, _actor, { x, y, radius }) => {
      column(kit, x, y, 0.8, 4.5, 0.5, GHOST);
      kit.wave(x, y, radius * 1.3, 0.35, GHOST);
      debris(kit, x, y, 10, EARTH);
    },
    // Rings, cups and coins of somebody who was buried with everything he had.
    'dunmarrow.goods': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius * 1.2, 0.4, GOLD);
      kit.run(0.45, (age) => {
        const { view } = actor;
        for (let i = 0; i < 10; i++) {
          const angle = (i / 10) * Math.PI * 2 + age * 5;
          const reach = radius * (0.95 - age * 0.35);
          kit.emit({
            x: view.x + Math.cos(angle) * reach,
            y: 0.2 + age * 2.6 + (i % 3) * 0.16,
            z: -view.y + Math.sin(angle) * reach,
            life: 0.07,
            from: 0.34,
            to: 0.2,
            color: i % 4 ? GOLD : GHOST,
            shape: i % 2 ? 4 : 5,
            glow: 1,
          });
        }
      });
    },
    'dunmarrow.funeral': (kit, actor, { x, y, radius }) => {
      for (let i = 0; i < TOMBS; i++) {
        const angle = (i / TOMBS) * Math.PI * 2;
        const [px, py] = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
        debris(kit, px, py, 4, EARTH, 1.1);
        dust(kit, px, py, 3, Math.cos(angle), Math.sin(angle), 0.4);
      }
      kit.wave(x, y, radius * 1.1, 0.5, GHOST);
      kit.cracks(x, y, 2.4);
      kit.shake(0.32, actor.id, x, y, 14);
    },
  },
  frame: (kit, actor, dt) => {
    // The heart between the ribs.
    if (Math.random() > dt * 9) return;
    const { x, y, z } = actor.model.socket('chest', kit.spot);
    kit.emit({
      x: x + rand(-0.15, 0.15),
      y: y + rand(-0.2, 0.2),
      z: z + rand(-0.15, 0.15),
      vy: rand(0.4, 1),
      life: rand(0.5, 0.9),
      from: 0.1,
      to: 0.02,
      color: GHOST,
      glow: 1,
    });
  },
};

/** The mounds. Enemies who step on one trample it, so its border is worth seeing. */
export const barrowEffects: EffectScript = {
  frame: (kit, { view, def, model }, dt) => {
    if (!(view.flags & FLAG.alive)) return;
    const { x, y, z } = model.socket('door', kit.spot);
    const beat = 1.5 + 0.2 * Math.sin(kit.time * 3 + view.id);
    kit.emit({ x, y, z, life: 0.05, from: beat, to: beat, color: [0.16, 0.7, 0.42, 0.5], glow: 1 });
    const own = view.team === viewer.team;
    kit.decals.ring(view.x, view.y, def.radius * 1.15, own ? [0.3, 1.1, 0.7, 0.5] : [1.5, 0.4, 0.25, 0.6]);
    motes(kit, view.x, view.y, 0.8, 1.5, dt, GHOST, 0.6);
  },
};
