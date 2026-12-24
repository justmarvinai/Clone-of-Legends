import { readMark } from '../../../sim/core/marks.ts';
import type { UnitActor } from '../units/views.ts';
import { drawFlock } from './champions/bastian.ts';
import { drawRivets } from './champions/okko.ts';
import type { EffectKit } from './kit.ts';
import { INK, INKLIGHT, WAX } from './looks.ts';
import type { Rgba } from './particles.ts';
import { FLAME } from './shapes.ts';

/** Height of the signs over the head, above the health bar. */
const ABOVE = 1.55;
const WORDS: Rgba = [1.6, 1, 2.8, 1];

/** Line in the plane that faces the camera: `u` to the right, `v` up. */
function dash(
  kit: EffectKit,
  x: number,
  y: number,
  z: number,
  [u0, v0, u1, v1]: readonly [number, number, number, number],
  width: number,
  color: Rgba,
): void {
  kit.streaks.add(x + u0, y + v0, z, x + u1, y + v1, z, width, color);
  kit.streaks.add(x + u1, y + v1, z, x + u0, y + v0, z, width, color);
}

/** Open debts, writing and the glow of the wounded: what abilities have left on somebody, for everybody to read. */
export function drawSigns(kit: EffectKit, actor: UnitActor, dt: number): void {
  const { view, def, floor } = actor;
  const { marks, x, lift } = view;
  if (marks === 0) return;
  const z = -view.y;
  const top = floor + lift + def.height + ABOVE;
  const debt = readMark(marks, 'debt');
  // Tally marks, one for every third of what she can demand.
  for (let i = 0; i < debt; i++) {
    const u = (i - (debt - 1) / 2) * 0.3;
    dash(kit, x, top, z, [u - 0.04, -0.27, u + 0.04, 0.27], 0.24, WAX);
  }
  const ink = readMark(marks, 'ink');
  for (let i = 0; i < ink; i++) {
    const angle = kit.time * 2.4 + i * Math.PI;
    const at = {
      x: x + Math.cos(angle) * 0.85,
      y: floor + lift + def.height * 0.6,
      z: z + Math.sin(angle) * 0.85,
    };
    kit.emit({ ...at, life: 0.045, from: 0.5, to: 0.5, color: INKLIGHT, glow: 1 });
    kit.emit({ ...at, life: 0.045, from: 0.34, to: 0.34, color: INK, fade: INK, shape: 5 });
  }
  if (readMark(marks, 'glow') && Math.random() < dt * 16) {
    kit.emit({
      x: x + (Math.random() - 0.5) * 0.7,
      y: floor + lift + def.height * (0.3 + Math.random() * 0.6),
      z: z + (Math.random() - 0.5) * 0.7,
      vy: 1.2,
      life: 0.45,
      from: 0.42,
      to: 0.08,
      color: FLAME,
      fade: [1.1, 0.12, 0.03, 0],
      shape: 6,
      glow: 1,
    });
  }
  sentence(kit, x, top, z, marks);
  drawRivets(kit, actor);
  drawFlock(kit, actor, dt);
}

const NAMES = ['first', 'second', 'third'] as const;

/** Her last three words, from left to right: a stroke, a dot, a line crossed out. */
function sentence(kit: EffectKit, x: number, y: number, z: number, marks: number): void {
  const words = NAMES.map((name) => readMark(marks, name)).filter((word) => word > 0);
  words.forEach((word, i) => {
    const u = (i - (words.length - 1) / 2) * 0.62;
    if (word === 1) dash(kit, x + u, y, z, [-0.2, 0, 0.2, 0], 0.2, WORDS);
    else if (word === 2) {
      kit.emit({ x: x + u, y, z, life: 0.045, from: 0.62, to: 0.62, color: WORDS, glow: 1 });
      kit.emit({ x: x + u, y, z, life: 0.045, from: 0.3, to: 0.3, color: [2.6, 2.2, 3, 1], glow: 1 });
    } else {
      dash(kit, x + u, y, z, [-0.18, -0.12, 0.18, 0.12], 0.17, WORDS);
      dash(kit, x + u, y, z, [-0.18, 0.12, 0.18, -0.12], 0.17, WORDS);
    }
  });
}
