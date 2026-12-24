import { readMark } from '../../../../sim/core/marks.ts';
import { ACTION } from '../../../../worker/protocol.ts';
import type { ProjectileView } from '../../../game/snapshots.ts';
import { ease } from '../../motion.ts';
import type { UnitActor } from '../../units/views.ts';
import { debris, dust } from '../bursts.ts';
import { type EffectKit, type EffectScript, rand } from '../kit.ts';
import type { Rgba } from '../particles.ts';
import { lance, ringOf, sweep } from '../shapes.ts';

/** Rose quartz, the light in all of his stones. */
export const QUARTZ: Rgba = [2.7, 0.8, 1.6, 1];
const STONE: Rgba = [0.6, 0.62, 0.7, 1];
const MOSS: Rgba = [0.42, 0.55, 0.24, 1];

interface Sheep {
  x: number;
  y: number;
  facing: number;
  /** 0 to 1 while it puts itself together. */
  size: number;
  /** Distance walked, for the steps. */
  way: number;
}

/** Where each of them wants to be behind the shepherd: distance and angle. */
const PLACES: readonly (readonly [number, number])[] = [
  [1.75, 2.35],
  [1.85, -2.4],
  [2.5, 3.1],
  [2.9, 2.55],
];
const flocks = new Map<number, Sheep[]>();

/** Sheep hop. Boulders hop badly. */
function hop(kit: EffectKit, x: number, y: number, facing: number, way: number, size: number): void {
  const step = Math.sin(way * 3.4);
  kit.pieces.add('sheep', x, y, Math.abs(step) * 0.2 * size, facing, {
    pitch: Math.cos(way * 3.4) * 0.16 * Math.sign(step),
    roll: Math.sin(way * 1.7) * 0.06,
    scale: size,
  });
}

/** The flock around whoever carries its mark: the shepherd himself, or a friend it was sent to. */
export function drawFlock(kit: EffectKit, actor: UnitActor, dt: number): void {
  const { view, def, id } = actor;
  const count = readMark(view.marks, 'flock');
  if (count === 0) return;
  let flock = flocks.get(id);
  if (!flock) {
    flock = [];
    flocks.set(id, flock);
  }
  if (flock.length > count) flock.length = count;
  while (flock.length < count) {
    flock.push({ x: view.x, y: view.y, facing: view.facing, size: 0, way: flock.length * 0.7 });
  }
  const guards = def.id !== 'bastian';
  flock.forEach((sheep, i) => {
    const angle = guards ? kit.time * 1.5 + (i / count) * Math.PI * 2 : view.facing + PLACES[i][1];
    const reach = guards ? def.radius + 0.85 : PLACES[i][0];
    const goalX = view.x + Math.cos(angle) * reach;
    const goalY = view.y + Math.sin(angle) * reach;
    // After a leap or a blink nobody has to watch them run after him.
    if (Math.hypot(goalX - sheep.x, goalY - sheep.y) > 7) {
      sheep.x = goalX;
      sheep.y = goalY;
      sheep.size = 0;
    }
    const nextX = ease(sheep.x, goalX, guards ? 14 : 6.5, dt);
    const nextY = ease(sheep.y, goalY, guards ? 14 : 6.5, dt);
    const walked = Math.hypot(nextX - sheep.x, nextY - sheep.y);
    if (walked > dt * 0.6) {
      const wanted = Math.atan2(nextY - sheep.y, nextX - sheep.x);
      const turn = Math.atan2(Math.sin(wanted - sheep.facing), Math.cos(wanted - sheep.facing));
      sheep.facing += turn * Math.min(1, dt * 12);
      sheep.way += walked;
    } else {
      // Standing sheep put all four feet on the ground.
      sheep.way = ease(sheep.way, Math.round((sheep.way * 3.4) / Math.PI) * (Math.PI / 3.4), 10, dt);
    }
    sheep.x = nextX;
    sheep.y = nextY;
    sheep.size = Math.min(1, sheep.size + dt * 3.5);
    hop(kit, sheep.x, sheep.y, sheep.facing, sheep.way, sheep.size * 0.78);
  });
}

/** Q: as many as he had, one behind the other in two rows, inside the width of the rules. */
const charge = (count: number) => (kit: EffectKit, shot: ProjectileView, dt: number) => {
  const { x, y, dirX, dirY, radius, id } = shot;
  const facing = Math.atan2(dirY, dirX);
  for (let i = 0; i < count; i++) {
    const across = (count === 1 ? 0 : i % 2 ? 1 : -1) * radius * 0.52;
    const back = Math.floor(i / 2) * 1.25 + (i % 2) * 0.35;
    const [px, py] = [x - dirX * back - dirY * across, y - dirY * back + dirX * across];
    hop(kit, px, py, facing, kit.time * 5.5 + i * 1.3 + id, 1);
    if (Math.random() < dt * 22) dust(kit, px, py, 1, -dirX, -dirY, 0.25);
  }
  const tail = 2.6;
  kit.streaks.add(x - dirX * tail, 0.5, -(y - dirY * tail), x, 0.5, -y, radius * 1.6, [0.9, 0.3, 0.55, 0.6]);
  kit.decals.box(x - dirX * 0.7, y - dirY * 0.7, dirX, dirY, 2.6, radius * 2, [0.9, 0.3, 0.55, 0.3]);
};

/** R: the whole hill comes along. */
function herd(kit: EffectKit, { x, y, dirX, dirY, radius, id }: ProjectileView, dt: number): void {
  const facing = Math.atan2(dirY, dirX);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 5; i++) {
      // Nobody stands in line, but everybody stays inside.
      const loose = Math.sin(row * 12.9 + i * 78.2 + id) * 0.5;
      const across = ((i + (row % 2 ? 0.5 : 0) - 2.25) / 2.6) * radius * 0.92 + loose * 0.4;
      const back = row * 1.35 + loose + 0.2;
      const [px, py] = [x - dirX * back - dirY * across, y - dirY * back + dirX * across];
      hop(kit, px, py, facing + loose * 0.2, kit.time * 5 + i * 2.1 + row * 1.7, 1.15 + loose * 0.4);
      if (Math.random() < dt * 9) dust(kit, px, py, 1, -dirX, -dirY, 0.4);
    }
  }
  kit.decals.box(x - dirX * 0.4, y - dirY * 0.4, dirX, dirY, 1.4, radius * 2, [1.5, 0.45, 0.9, 0.42]);
  kit.shake(dt * 1.6, 0, x, y, 12);
}

export const bastianEffects: EffectScript = {
  shots: {
    'bastian.sheep_1': { draw: charge(1) },
    'bastian.sheep_2': { draw: charge(2) },
    'bastian.sheep_3': { draw: charge(3) },
    'bastian.sheep_4': { draw: charge(4) },
    'bastian.herd': {
      draw: herd,
      end: (kit, { x, y, dirX, dirY, radius }) => {
        for (let i = 0; i < 9; i++) {
          const across = rand(-radius, radius);
          const [px, py] = [x - dirY * across - dirX * rand(0, 4), y + dirX * across - dirY * rand(0, 4)];
          debris(kit, px, py, 3, STONE, 0.9);
          dust(kit, px, py, 2, dirX, dirY, 0.6);
        }
      },
    },
  },
  casts: {
    'bastian.send_them': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      dust(kit, x + dirX, y + dirY, 8, -dirX, -dirY, 0.8);
      kit.wave(x, y, 1.9, 0.3, QUARTZ);
    },
    'bastian.stampede': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      kit.shake(0.3, actor.id, x, y, 16);
      kit.wave(x, y, 3.6, 0.5, QUARTZ);
      for (let i = -3; i <= 3; i++) dust(kit, x - dirY * i, y + dirX * i, 4, dirX, dirY, 0.8);
    },
  },
  bursts: {
    'bastian.shatter': (kit, actor, { x, y, dirX, dirY }) => {
      const [px, py] = [x + dirX * 1.2, y + dirY * 1.2];
      debris(kit, px, py, 13, STONE, 1.1);
      debris(kit, px, py, 4, MOSS, 0.8);
      ringOf(kit, px, py, 1.3, 12, QUARTZ);
      kit.emit({ x: px, y: 0.8, z: -py, life: 0.16, from: 2.2, to: 0.9, color: QUARTZ, shape: 4, glow: 1 });
      kit.shake(0.06, actor.id, x, y);
    },
    'bastian.reform': (kit, _actor, { x, y }) => {
      kit.wave(x, y, 1.9, 0.4, [1.3, 0.4, 0.8, 0.8]);
      ringOf(kit, x, y, 1.6, 10, QUARTZ);
    },
    'bastian.gather': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius * 1.3, 0.4, QUARTZ);
      dust(kit, x, y, 12, 0, 0, radius * 0.7);
      ringOf(kit, x, y, radius, 14, QUARTZ);
      const { view } = actor;
      const [dx, dy] = [x - view.x, y - view.y];
      const gap = Math.hypot(dx, dy);
      if (gap > 1) lance(kit, view.x, view.y, dx / gap, dy / gap, gap, 0.6, 0.6, 0.3, QUARTZ);
    },
    // The staff goes once around him and ends where he points. Whoever is close enough goes along.
    'bastian.crook': (kit, actor, { x, y, dirX, dirY, radius }) => {
      const goal = Math.atan2(dirY, dirX);
      sweep(kit, x, y, radius * 0.92, goal - Math.PI * 1.35, Math.PI * 1.35, 0.42, QUARTZ);
      kit.wave(x, y, radius * 1.05, 0.34, [1.5, 0.5, 0.95, 0.8]);
      dust(kit, x + dirX, y + dirY, 9, dirX, dirY, 0.6);
      actor.swing = 0.42;
    },
  },
  frame: (kit, actor, dt) => {
    const { view, model, id } = actor;
    if (view.action === ACTION.attack && view.progress > 0.45) actor.swing = 0.17;
    actor.swing -= dt;
    if (actor.swing > 0) kit.trails.feed(id, model.socket('muzzle', kit.spot), QUARTZ, 0.42);
  },
};
