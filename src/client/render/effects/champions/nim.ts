import { FACE, type Face } from '../../../../content/champions/nim/coin.ts';
import { readMark } from '../../../../sim/core/marks.ts';
import type { ProjectileView, ZoneView } from '../../../game/snapshots.ts';
import type { UnitActor } from '../../units/views.ts';
import { sparkle } from '../bursts.ts';
import { type BurstEvent, type EffectKit, type EffectScript, rand } from '../kit.ts';
import type { Rgba } from '../particles.ts';
import { column, papers, ringOf } from '../shapes.ts';

/** Gold for heads, silver for tails. Nobody should have to read a word to know which one is up. */
export const HEADS: Rgba = [2.8, 1.8, 0.5, 1];
export const TAILS: Rgba = [1, 1.7, 2.8, 1];
/** Radius of the model of the coin. */
const RADIUS = 0.27;
/** Tilt at which a coin looks straight into the camera. */
const TOWARD_CAMERA = 0.62;
/** Seconds of the flip over the head. */
const FLIP = 0.42;
const SUN: Rgba = [0.95, 0.68, 0.17, 1];
const TEAL: Rgba = [0.12, 0.62, 0.65, 1];

const faceIn = (visual: string): Face =>
  visual.endsWith('_heads') ? FACE.heads : visual.endsWith('_tails') ? FACE.tails : FACE.both;

/** During the ultimate both faces show in turns. */
const lightOf = (face: Face, time: number): Rgba =>
  face === FACE.heads || (face === FACE.both && Math.floor(time * 12) % 2 === 0) ? HEADS : TAILS;

const flips = new Map<number, number>();

/** The coin over the head: everybody may know which face comes next. */
function sign(kit: EffectKit, { id, view, def, floor }: UnitActor): void {
  const face = readMark(view.marks, 'coin');
  if (face === 0) return;
  const since = kit.time - (flips.get(id) ?? -1);
  const turn = since < FLIP ? since / FLIP : 1;
  const over = face === FACE.tails ? Math.PI : 0;
  const spin = face === FACE.both ? kit.time * 9 : (1 - turn) * -Math.PI * 3;
  const height = floor + view.lift + def.height + 1.62 + Math.sin(turn * Math.PI) * 0.9;
  kit.pieces.add('coin', view.x, view.y, height, 0, { roll: TOWARD_CAMERA + over + spin, scale: 1.45 });
  const light = lightOf(face as Face, kit.time);
  kit.emit({
    x: view.x,
    y: height,
    z: -view.y - 0.1,
    life: 0.05,
    from: 1.5,
    to: 1.5,
    color: [light[0] * 0.22, light[1] * 0.22, light[2] * 0.22, 0.4],
    glow: 1,
  });
}

/** Coins that jump out of somewhere. Small discs of light are enough at this size. */
function coins(kit: EffectKit, x: number, y: number, count: number, force = 1, height = 1): void {
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const push = rand(1.5, 5) * force;
    const color = i % 2 ? HEADS : TAILS;
    kit.emit({
      x,
      y: height,
      z: -y,
      vx: Math.cos(angle) * push,
      vy: rand(3, 7.5) * force,
      vz: Math.sin(angle) * push,
      life: rand(0.45, 0.85),
      from: rand(0.13, 0.2),
      to: 0.08,
      color: [color[0] * 0.7, color[1] * 0.7, color[2] * 0.7, 1],
      gravity: 17,
      drag: 0.7,
      shape: 5,
      glow: 1,
    });
  }
}

/** The big coin on its way: flat like a plate, as wide as in the rules. */
function plate(kit: EffectKit, { visual, x, y, dirX, dirY, radius }: ProjectileView): void {
  const face = faceIn(visual);
  const light = lightOf(face, kit.time);
  const scale = (radius / RADIUS) * 0.95;
  const roll = face === FACE.both ? kit.time * 15 : face === FACE.tails ? Math.PI + 0.12 : 0.12;
  kit.pieces.add('coin', x, y, 1.05, kit.time * 19, { roll, scale });
  kit.streaks.add(x - dirX * 3.2, 1.05, -(y - dirY * 3.2), x, 1.05, -y, radius * 1.5, light);
  kit.decals.add(2, x, y, radius * 1.7, radius * 1.7, 0, [
    light[0] * 0.3,
    light[1] * 0.3,
    light[2] * 0.3,
    0.5,
  ]);
  if (Math.random() < 0.5) {
    kit.emit({
      x: x + rand(-radius, radius),
      y: 1.05,
      z: -y + rand(-radius, radius),
      vx: -dirX * 2,
      vz: dirY * 2,
      life: 0.3,
      from: 0.12,
      to: 0.02,
      color: light,
      shape: 2,
      glow: 1,
    });
  }
}

function penny(kit: EffectKit, { id, x, y, dirX, dirY }: ProjectileView): void {
  const light = id % 2 ? HEADS : TAILS;
  kit.pieces.add('coin', x, y, 1.3, Math.atan2(dirY, dirX), { roll: kit.time * 22 + id, scale: 0.72 });
  kit.streaks.add(x - dirX * 1.7, 1.3, -(y - dirY * 1.7), x, 1.3, -y, 0.26, light);
}

/** W: it falls out of the sky, turning over and over, and the face it was called with comes out on top. */
export function fallingCoin(kit: EffectKit, { visual, x, y, radius, remaining }: ZoneView): void {
  const face = faceIn(visual);
  const light = lightOf(face, kit.time);
  const over = face === FACE.tails ? Math.PI : 0;
  const scale = (radius / RADIUS) * 0.42;
  kit.pieces.add('coin', x, y, 0.12 + remaining * 13, 0.4, { roll: over + remaining * 17, scale });
  const near = Math.max(0, 1 - remaining / 0.9);
  kit.decals.add(2, x, y, radius * near, radius * near, 0, [
    light[0] * 0.28,
    light[1] * 0.28,
    light[2] * 0.28,
    0.45,
  ]);
}

/** Heads bursts outward like a small sun, tails drags the light into the middle. */
function landed(kit: EffectKit, actor: UnitActor, { x, y, radius, visual }: BurstEvent): void {
  const face = faceIn(visual);
  const over = face === FACE.tails ? Math.PI : 0;
  const scale = (radius / RADIUS) * 0.42;
  // It lies there for a moment, so that late eyes still see what was thrown.
  kit.run(0.75, (age) => {
    const sink = Math.max(0, age - 0.7) / 0.3;
    const wobble = Math.sin(age * 38) * 0.12 * Math.max(0, 1 - age * 2.4);
    kit.pieces.add('coin', x, y, 0.12 - sink * 0.4, 0.4, { roll: over + wobble, scale });
  });
  kit.cracks(x, y, radius * 0.6, 1.4);
  kit.shake(0.1, actor.id, x, y);
  if (face !== FACE.tails) {
    kit.wave(x, y, radius * 1.05, 0.4, HEADS);
    ringOf(kit, x, y, radius, 22, HEADS);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      kit.strip(x + dx * radius * 0.45, y + dy * radius * 0.45, dx, dy, radius * 0.5, 0.3, 0.45, HEADS);
    }
  }
  if (face !== FACE.heads) {
    kit.run(0.4, (age) => {
      const left = 1 - age;
      kit.decals.ring(x, y, radius * left, [TAILS[0], TAILS[1], TAILS[2], left], 0.12);
    });
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      kit.emit({
        x: x + dx * radius,
        y: rand(0.2, 1),
        z: -(y + dy * radius),
        vx: (-dx - dy * 0.5) * radius * 3,
        vz: (dy - dx * 0.5) * radius * 3,
        life: 0.32,
        from: 0.15,
        to: 0.03,
        color: TAILS,
        shape: 2,
        glow: 1,
      });
    }
  }
}

function sleight(kit: EffectKit, _actor: UnitActor, { x, y, visual }: BurstEvent): void {
  const face = faceIn(visual);
  papers(kit, x, y, 9, 1, SUN);
  papers(kit, x, y, 9, 1, TEAL);
  if (face !== FACE.tails) sparkle(kit, x, y, HEADS);
  if (face !== FACE.heads) sparkle(kit, x, y, TAILS);
  kit.wave(x, y, 1.6, 0.35, lightOf(face, 0));
}

export const nimEffects: EffectScript = {
  attack: (kit, actor) => {
    const { x, y, z } = actor.model.socket('muzzle', kit.spot);
    kit.emit({ x, y, z, life: 0.12, from: 0.9, to: 0.3, color: HEADS, shape: 4, glow: 1 });
  },
  shots: {
    'nim.attack': { draw: penny },
    'nim.toss_heads': { draw: plate },
    'nim.toss_tails': { draw: plate },
    'nim.toss_both': { draw: plate },
  },
  bursts: {
    'nim.flip': (kit, { id }) => flips.set(id, kit.time),
    'nim.landed_heads': landed,
    'nim.landed_tails': landed,
    'nim.landed_both': landed,
    'nim.sleight_heads': sleight,
    'nim.sleight_tails': sleight,
    'nim.sleight_both': sleight,
    // The one who was hit was only a coat full of small change.
    'nim.purse': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius * 1.05, 0.35, HEADS);
      coins(kit, x, y, 34, 1.15);
      papers(kit, x, y, 8, 1.2, SUN);
      papers(kit, x, y, 8, 1.2, TEAL);
      kit.shake(0.07, actor.id, x, y);
    },
    'nim.double': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius * 1.1, 0.45, HEADS);
      kit.wave(x, y, radius * 0.8, 0.55, TAILS);
      column(kit, x, y, 0.9, 6, 0.6, HEADS);
      coins(kit, x, y, 26, 1.1, 2);
      kit.shake(0.08, actor.id, x, y);
    },
  },
  frame: (kit, actor, dt) => {
    sign(kit, actor);
    if (readMark(actor.view.marks, 'coin') !== FACE.both || Math.random() > dt * 26) return;
    const { x, y } = actor.view;
    const angle = kit.time * 7;
    kit.emit({
      x: x + Math.cos(angle) * 0.8,
      y: rand(0.3, 2),
      z: -y + Math.sin(angle) * 0.8,
      vy: 1.4,
      life: 0.5,
      from: 0.15,
      to: 0.03,
      color: Math.random() < 0.5 ? HEADS : TAILS,
      shape: 2,
      glow: 1,
    });
  },
};
