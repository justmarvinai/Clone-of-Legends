import type { ZoneView } from '../../../game/snapshots.ts';
import type { UnitActor } from '../../units/views.ts';
import { dust } from '../bursts.ts';
import { type EffectKit, type EffectScript, rand } from '../kit.ts';
import { INK, INKLIGHT } from '../looks.ts';
import type { Rgba } from '../particles.ts';
import { lance, papers, splash } from '../shapes.ts';

const DRY: Rgba = [0.045, 0.025, 0.09, 0.8];

/** Seconds until a dot lands, as long as its area lasts. */
const LANDING = 0.65;

/** Wet ink along a line, written as fast as the shot flies. */
function writeLine(
  kit: EffectKit,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  length: number,
  width: number,
  speed: number,
): void {
  for (let at = 0.8; at < length; at += width * 0.72) {
    const px = x + dirX * at;
    const py = y + dirY * at;
    kit.after(at / speed, () => kit.stain(px, py, width * rand(0.62, 0.8), 1.6, DRY));
  }
}

/** E, and the same word in the ultimate: a cut through everything on the way. */
function cut(
  kit: EffectKit,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  length: number,
  width: number,
): void {
  kit.strip(x, y, dirX, dirY, length, width, 0.4, [INKLIGHT[0], INKLIGHT[1], INKLIGHT[2], 0.75]);
  lance(kit, x, y, dirX, dirY, length, 1.1, 1.3, 0.28, INKLIGHT);
  writeLine(kit, x, y, dirX, dirY, length, width * 0.8, 40);
  for (let i = 0; i < 12; i++) {
    const at = rand(0.1, 1) * length;
    splash(kit, x + dirX * at, y + dirY * at, 1, INK, 0.55, 0.8);
  }
}

function blot(kit: EffectKit, x: number, y: number, radius: number, force: number): void {
  kit.stain(x, y, radius, 2.4, DRY);
  kit.wave(x, y, radius * 1.05, 0.4, INKLIGHT);
  splash(kit, x, y, Math.round(14 * force), INK, force, 0.4);
  kit.emit({
    x,
    y: 1,
    z: -y,
    life: 0.14,
    from: 3 * force,
    to: 1.6 * force,
    color: INKLIGHT,
    shape: 4,
    glow: 1,
  });
}

/** The dot on its way down, for `areas.ts`. Its shadow fills the area while it falls. */
export function fallingDot(kit: EffectKit, { x, y, radius, remaining }: ZoneView): void {
  const left = Math.min(1, Math.max(0, remaining / LANDING));
  const near = 1 - left;
  kit.decals.add(8, x, y, radius * near, radius * near, 0, [0.03, 0.015, 0.07, 0.75], 0, 3);
  kit.decals.ring(x, y, CORE, [INKLIGHT[0], INKLIGHT[1], INKLIGHT[2], 0.55 + near * 0.45], 0.07, 0.25 * near);
  const height = 0.5 + left * left * 15;
  const size = 1.3 + left * 0.5;
  kit.emit({ x, y: height, z: -y, life: 0.045, from: size, to: size, color: INK, fade: INK, shape: 5 });
  kit.streaks.add(x, height + 3.6 * (0.4 + left), -y, x, height + 0.4, -y, 0.9, [
    INKLIGHT[0],
    INKLIGHT[1],
    INKLIGHT[2],
    0.6,
  ]);
}

/** Middle of the dot that stuns, see `fullStop` in the content. */
const CORE = 1;

export const vesperaEffects: EffectScript = {
  attack: (kit, actor) => {
    const { x, y, z } = actor.model.socket('muzzle', kit.spot);
    kit.emit({ x, y, z, life: 0.1, from: 1.1, to: 0.5, color: INKLIGHT, shape: 4, glow: 1 });
  },
  casts: {
    'vespera.stroke': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      const { range, width, speed } = actor.def.abilities.Q!.values;
      writeLine(kit, x, y, dirX, dirY, range[0], width[0], speed[0]);
      const tip = actor.model.socket('muzzle', kit.spot);
      kit.emit({
        x: tip.x,
        y: tip.y,
        z: tip.z,
        life: 0.14,
        from: 2.2,
        to: 1,
        color: INKLIGHT,
        shape: 4,
        glow: 1,
      });
      splash(kit, x + dirX, y + dirY, 6, INK, 0.5, 1.2);
    },
    'vespera.strikethrough': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      const { range, width, speed } = actor.def.abilities.E!.values;
      dust(kit, x, y, 6, -dirX, -dirY, 0.4);
      papers(kit, x, y, 5, 0.7);
      actor.swing = range[0] / speed[0] + 0.05;
      // A wall may stop her, so the line grows with her.
      kit.after(range[0] / speed[0] - 0.02, () => {
        const way = Math.hypot(actor.view.x - x, actor.view.y - y) + actor.def.radius;
        cut(kit, x, y, dirX, dirY, way, width[0]);
      });
    },
  },
  bursts: {
    'vespera.stop': (kit, actor, { x, y, radius }) => {
      blot(kit, x, y, radius, 1.2);
      kit.shake(0.12, actor.id, x, y);
    },
    'vespera.period': (kit, _actor, { x, y, radius }) => blot(kit, x, y, radius, 1),
    'vespera.slash': (kit, actor, { x, y, dirX, dirY, radius }) => {
      cut(kit, x, y, dirX, dirY, radius, actor.def.abilities.E!.values.width[0]);
    },
    'vespera.final_draft': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius, 0.5, INKLIGHT);
      papers(kit, x, y, 26, 1.5);
      whirl(kit, actor);
      kit.shake(0.22, actor.id, x, y);
    },
  },
  frame: (kit, actor, dt) => {
    const { view, model } = actor;
    if (view.action === 1 && view.progress > 0.35) actor.swing = 0.12;
    actor.swing -= dt;
    if (actor.swing > 0) kit.trails.feed(actor.id, model.socket('muzzle', kit.spot), INKLIGHT, 0.4);
    // Her hair never quite dries.
    if (Math.random() > dt * 5) return;
    const { x, y, z } = model.socket('chest', kit.spot);
    const back = view.facing + Math.PI;
    kit.emit({
      x: x + Math.cos(back) * 0.55 + rand(-0.15, 0.15),
      y: y + rand(0.2, 0.7),
      z: z - Math.sin(back) * 0.55 + rand(-0.15, 0.15),
      life: rand(0.4, 0.7),
      from: 0.11,
      to: 0.05,
      color: INK,
      gravity: 7,
      shape: 5,
    });
  },
};

/** Lines of light turn around her while everything is written once more. */
function whirl(kit: EffectKit, { view }: UnitActor): void {
  const { x, y } = view;
  kit.run(0.55, (age) => {
    const left = 1 - age;
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4 + age * 7;
      const radius = 0.8 + age * 2.2;
      const height = 0.3 + (i % 6) * 0.42 + age * 1.4;
      kit.streaks.add(
        x + Math.cos(angle) * radius,
        height,
        -y + Math.sin(angle) * radius,
        x + Math.cos(angle + 0.7) * radius,
        height + 0.1,
        -y + Math.sin(angle + 0.7) * radius,
        0.3 * left,
        [INKLIGHT[0], INKLIGHT[1], INKLIGHT[2], left],
      );
    }
  });
}
