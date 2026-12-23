import { ACTION, FLAG } from '../../../../worker/protocol.ts';
import type { UnitActor } from '../../units/views.ts';
import { debris, dust } from '../bursts.ts';
import { type BurstEvent, type EffectKit, type EffectScript, rand } from '../kit.ts';
import { BRASS, DUST } from '../looks.ts';

const RING: readonly [number, number, number, number] = [2.4, 1.8, 0.8, 1];

/** Sound made visible: three rings that follow each other. */
function toll(kit: EffectKit, actor: UnitActor, { x, y, radius }: BurstEvent): void {
  for (let i = 0; i < 3; i++) {
    kit.wave(x, y, radius * (1.1 - i * 0.22), 0.45 + i * 0.12, [RING[0], RING[1], RING[2], 1 - i * 0.25]);
  }
  const spot = actor.model.socket('muzzle', kit.spot);
  kit.emit({
    x: spot.x,
    y: spot.y,
    z: spot.z,
    life: 0.2,
    from: 2.4,
    to: 1.2,
    color: RING,
    shape: 4,
    glow: 1,
  });
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    kit.emit({
      x: x + Math.cos(angle) * 0.8,
      y: 0.5,
      z: -y + Math.sin(angle) * 0.8,
      vx: Math.cos(angle) * radius * 4,
      vy: rand(0, 1.4),
      vz: Math.sin(angle) * radius * 4,
      life: rand(0.3, 0.5),
      from: 0.1,
      to: 0.02,
      color: BRASS,
      drag: 4,
      shape: 2,
      glow: 1,
    });
  }
  kit.shake(0.08, actor.id, x, y);
}

function release(kit: EffectKit, actor: UnitActor, { x, y, dirX, dirY, radius }: BurstEvent): void {
  actor.model.play('release');
  const angle = Math.atan2(dirY, dirX);
  kit.mark({
    shape: 7,
    x,
    y,
    radius: radius * 1.05,
    spread: 1.7,
    angle,
    life: 0.42,
    color: [2.6, 1.9, 0.8, 1],
  });
  kit.mark({
    shape: 7,
    x,
    y,
    radius: radius * 0.8,
    spread: 1.5,
    angle,
    life: 0.3,
    color: [1.6, 1.2, 0.7, 0.8],
  });
  for (let i = 0; i < 34; i++) {
    const a = angle + rand(-0.8, 0.8);
    const push = rand(6, 16);
    kit.emit({
      x: x + Math.cos(a) * 0.9,
      y: rand(0.2, 1.4),
      z: -y - Math.sin(a) * 0.9,
      vx: Math.cos(a) * push,
      vy: rand(0, 1.5),
      vz: -Math.sin(a) * push,
      life: rand(0.25, 0.5),
      from: i % 3 ? 0.1 : 0.4,
      to: i % 3 ? 0.02 : 1.2,
      color: i % 3 ? BRASS : DUST,
      drag: 4,
      shape: i % 3 ? 2 : 1,
      glow: i % 3 ? 1 : 0,
    });
  }
  kit.shake(0.16, actor.id, x, y);
}

function vice(kit: EffectKit, actor: UnitActor, { x, y, dirX, dirY, radius }: BurstEvent): void {
  kit.shake(0.42, actor.id, x, y);
  kit.cracks(x, y, 3);
  kit.wave(x, y, 4.4, 0.45, [2, 1.4, 0.6, 1]);
  for (let i = -radius; i <= radius; i += 0.55) {
    const px = x - dirY * i;
    const py = y + dirX * i;
    dust(kit, px, py, 2, -dirY * i, dirX * i, 0.5);
    kit.emit({
      x: px,
      y: rand(0.4, 2.6),
      z: -py,
      vx: rand(-5, 5),
      vy: rand(0, 5),
      vz: rand(-5, 5),
      life: rand(0.25, 0.5),
      from: 0.1,
      to: 0.02,
      color: BRASS,
      gravity: 12,
      shape: 2,
      glow: 1,
    });
  }
}

export const brannochEffects: EffectScript = {
  casts: {
    'brannoch.gate': (kit, actor, { x, y, dirX, dirY }) => {
      for (let i = -2.6; i <= 2.6; i += 0.65) {
        const px = x - dirY * i;
        const py = y + dirX * i;
        dust(kit, px, py, 2, rand(-1, 1), rand(-1, 1), 0.3);
        debris(kit, px, py, 1, [0.4, 0.3, 0.2, 1], 0.7);
      }
      kit.shake(0.14, actor.id, x, y);
    },
    'brannoch.charge': (kit, actor, { dirX, dirY }) => {
      dust(kit, actor.view.x, actor.view.y, 14, -dirX, -dirY, 0.6);
    },
    'brannoch.vice': (kit, actor, { x, y }) => {
      kit.shake(0.12, actor.id, x, y);
    },
  },
  bursts: {
    'brannoch.toll': toll,
    'brannoch.release': release,
    'brannoch.vice': vice,
    'brannoch.crash': (kit, _actor, { x, y, dirX, dirY }) => {
      kit.cracks(x + dirX * 0.5, y + dirY * 0.5, 1.2, 1.8);
      debris(kit, x, y, 12, [0.6, 0.5, 0.4, 1]);
      dust(kit, x, y, 10, -dirX, -dirY, 0.6);
      kit.wave(x, y, 1.9, 0.3, [2, 1.6, 1, 1]);
    },
  },
  frame: (kit, actor, dt) => {
    const { view, model } = actor;
    if (!(view.flags & FLAG.alive)) return;
    // The bell leaves a band of light while it swings.
    if (view.action === ACTION.attack && view.progress > 0.45) actor.swing = 0.16;
    actor.swing -= dt;
    if (actor.swing > 0) kit.trails.feed(actor.id, model.socket('muzzle', kit.spot), BRASS, 0.5);
    if (view.stance === 2 && Math.random() < dt * 50) {
      dust(kit, view.x, view.y, 2, -Math.cos(view.facing), -Math.sin(view.facing), 0.5);
    }
    if (view.stance === 1) {
      // The window in the door glows brighter while it stores blows.
      const { x, y, z } = model.socket('window', kit.spot);
      kit.emit({ x, y, z, life: 0.05, from: 1.1, to: 0.9, color: [1.4, 0.9, 0.35, 0.7], glow: 1 });
      const angle = view.facing;
      kit.decals.cone(view.x, view.y, Math.cos(angle), Math.sin(angle), 2, 2.7, [1.2, 0.95, 0.5, 0.35]);
    }
  },
};
