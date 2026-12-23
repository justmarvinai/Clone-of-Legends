import { FLAG } from '../../../../worker/protocol.ts';
import { dust, muzzleFlash } from '../bursts.ts';
import { type EffectKit, type EffectScript, rand } from '../kit.ts';
import { EMBER, GOLD } from '../looks.ts';

/** Seconds of incense that have not become a puff yet, per champion. */
const incense = new Map<number, number>();

/** The cloud covers exactly the circle that hides units. */
function fillWithSmoke(kit: EffectKit, x: number, y: number, radius: number, duration: number): void {
  const puffs = 64;
  for (let i = 0; i < puffs; i++) {
    const share = Math.sqrt((i + 0.5) / puffs);
    const angle = i * 2.39996;
    const size = rand(2.2, 3.2);
    const reach = Math.max(0, radius - size * 0.2) * share;
    const tone = rand(0.82, 1.05);
    kit.emit({
      x: x + Math.cos(angle) * reach * 0.5,
      y: rand(0.2, 1),
      z: -y + Math.sin(angle) * reach * 0.5,
      vx: Math.cos(angle) * reach * 0.5 * 2.5,
      vz: Math.sin(angle) * reach * 0.5 * 2.5,
      drag: 2.5,
      life: duration + rand(-0.1, 0.35),
      from: size * 0.5,
      to: size,
      color: [0.98 * tone, 0.9 * tone, 0.8 * tone, 0.82],
      fade: [0.84 * tone, 0.78 * tone, 0.76 * tone, 0.4],
      shape: 1,
    });
  }
  // Embers from the censer keep glowing inside.
  for (let i = 0; i < 26; i++) {
    const angle = rand(0, Math.PI * 2);
    const reach = Math.sqrt(Math.random()) * radius;
    kit.emit({
      x: x + Math.cos(angle) * reach,
      y: 0.3,
      z: -y + Math.sin(angle) * reach,
      vx: rand(-0.3, 0.3),
      vy: rand(0.4, 0.9),
      vz: rand(-0.3, 0.3),
      delay: rand(0, duration * 0.7),
      life: rand(0.9, 1.6),
      from: 0.09,
      to: 0.03,
      color: EMBER,
      glow: 1,
    });
  }
}

export const junoEffects: EffectScript = {
  attack: (kit, actor) => muzzleFlash(kit, actor, 0.75),
  casts: {
    'juno.ricochet': (kit, actor) => {
      muzzleFlash(kit, actor, 1.25, [2.8, 1.2, 0.35, 1]);
      kit.shake(0.05, actor.id, actor.view.x, actor.view.y);
    },
    'juno.censer': (kit, _actor, { x, y }) => {
      kit.wave(x, y, 4.2, 0.5, [1.3, 1.1, 0.8, 0.8]);
      fillWithSmoke(kit, x, y, 3.6, 4.5);
    },
    'juno.recoil': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      muzzleFlash(kit, actor, 1.9);
      kit.mark({
        shape: 7,
        x: x + dirX * 0.6,
        y: y + dirY * 0.6,
        radius: 5.2,
        spread: 0.7,
        angle: Math.atan2(dirY, dirX),
        life: 0.3,
        color: [2, 1.1, 0.4, 0.9],
      });
      kit.stain(x + dirX * 1.6, y + dirY * 1.6, 1.3, 2.4);
      kit.shake(0.12, actor.id, x, y);
    },
    'juno.canonize': (kit, actor, { dirX, dirY }) => {
      const { x, y } = actor.view;
      muzzleFlash(kit, actor, 2.6, [3.4, 2.4, 1.1, 1]);
      kit.wave(x, y, 5, 0.5, [2.2, 1.6, 0.8, 1]);
      kit.cracks(x, y, 1.7);
      dust(kit, x, y, 20, -dirX, -dirY, 0.8);
      kit.shake(0.38, actor.id, x, y);
      // Light stays along the whole path for a moment.
      for (let i = 2; i < 44; i += 0.8) {
        kit.emit({
          x: x + dirX * i + rand(-0.5, 0.5),
          y: rand(0.8, 1.9),
          z: -(y + dirY * i) + rand(-0.5, 0.5),
          vy: rand(0.2, 1),
          delay: i / 120,
          life: rand(0.35, 0.8),
          from: 0.13,
          to: 0.02,
          color: GOLD,
          fade: EMBER,
          glow: 1,
        });
      }
    },
  },
  /** Thin smoke from the censer under her rifle, thicker and glowing the longer she stands still. */
  frame: (kit, actor, dt) => {
    const { view, model } = actor;
    if (!(view.flags & FLAG.alive)) return;
    let due = (incense.get(actor.id) ?? 0) + dt * (5 + view.resource * 13);
    for (; due >= 1; due--) {
      const { x, y, z } = model.socket('censer', kit.spot);
      const lit = view.resource;
      kit.emit({
        x,
        y,
        z,
        vx: rand(-0.15, 0.15),
        vy: rand(0.6, 1.1),
        vz: rand(-0.15, 0.15),
        life: rand(0.7, 1.2),
        from: 0.09,
        to: 0.42,
        color: [0.95, 0.88, 0.8, 0.28 + lit * 0.12],
        shape: 1,
      });
      if (lit > 0.6) {
        kit.emit({
          x,
          y,
          z,
          vx: rand(-0.3, 0.3),
          vy: rand(0.5, 1.4),
          vz: rand(-0.3, 0.3),
          life: rand(0.4, 0.8),
          from: 0.07,
          to: 0.02,
          color: GOLD,
          glow: 1,
        });
      }
    }
    incense.set(actor.id, due);
  },
};
