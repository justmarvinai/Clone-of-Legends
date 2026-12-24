import type { UnitActor } from '../units/views.ts';
import { debris, dust } from './bursts.ts';
import { type BurstEvent, type EffectKit, type EffectScript, rand } from './kit.ts';
import { DUST, NIGHTLIGHT } from './looks.ts';
import type { Rgba } from './particles.ts';
import { flame, ringOf } from './shapes.ts';

/** Blows of the giants. Their rings are exactly as large as the area they hit. */

const SHADOW: Rgba = [0.03, 0.01, 0.06, 0.8];
const NIGHT_FLAME: Rgba = [0.9, 0.35, 2.4, 0.9];
const EARTH: Rgba = [0.42, 0.33, 0.22, 1];

function stomp(kit: EffectKit, actor: UnitActor, { x, y, radius }: BurstEvent): void {
  const night = actor.def.id === 'eclipse';
  kit.cracks(x, y, radius * 0.9);
  kit.wave(x, y, radius * 1.03, 0.4, night ? NIGHTLIGHT : [2, 1.5, 0.9, 1]);
  kit.wave(x, y, radius * 0.8, 0.55, night ? [0.8, 0.4, 1.8, 0.8] : [1.2, 0.9, 0.6, 0.8]);
  if (night) {
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * Math.PI * 2;
      const reach = radius * rand(0.5, 1);
      flame(kit, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 1.5, NIGHT_FLAME);
    }
  } else {
    debris(kit, x, y, 22, EARTH, 1.2);
    ringOf(kit, x, y, radius, 24, EARTH, 5);
  }
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    kit.emit({
      x: x + Math.cos(angle) * radius * 0.4,
      y: 0.3,
      z: -y + Math.sin(angle) * radius * 0.4,
      vx: Math.cos(angle) * radius * 2,
      vy: rand(0.2, 1),
      vz: Math.sin(angle) * radius * 2,
      life: rand(0.5, 0.9),
      from: 0.6,
      to: rand(1.5, 2.3),
      color: night ? [0.24, 0.16, 0.34, 0.55] : DUST,
      drag: 3.4,
      shape: 1,
    });
  }
  kit.shake(0.4, actor.id, x, y);
}

export const wildBursts: NonNullable<EffectScript['bursts']> = {
  'monster.stomp': stomp,
  'monster.sweep': (kit, actor, { x, y, dirX, dirY, radius }) => {
    const angle = Math.atan2(dirY, dirX);
    kit.mark({
      shape: 7,
      x,
      y,
      radius: radius * 1.05,
      spread: 1.7,
      angle,
      life: 0.45,
      color: [2, 1.6, 1, 1],
    });
    kit.mark({
      shape: 7,
      x,
      y,
      radius: radius * 0.8,
      spread: 1.6,
      angle,
      life: 0.35,
      color: [1.2, 1, 0.7, 0.9],
    });
    for (let i = 0; i < 44; i++) {
      const a = angle + rand(-0.82, 0.82);
      const push = rand(7, 20);
      const lump = i % 3 === 0;
      kit.emit({
        x: x + Math.cos(a) * 1.8,
        y: rand(0.2, 1.2),
        z: -y - Math.sin(a) * 1.8,
        vx: Math.cos(a) * push,
        vy: rand(0.5, 3),
        vz: -Math.sin(a) * push,
        life: rand(0.4, 0.8),
        from: lump ? 0.22 : 0.5,
        to: lump ? 0.1 : 1.6,
        color: lump ? EARTH : DUST,
        gravity: lump ? 12 : 0,
        drag: lump ? 1.5 : 4,
        shape: lump ? 5 : 1,
      });
    }
    kit.shake(0.3, actor.id, x, y);
  },
  'monster.nightfall': (kit, actor, { x, y, radius }) => {
    kit.stain(x, y, radius * 1.05, 2.6, SHADOW);
    kit.wave(x, y, radius * 1.05, 0.4, NIGHTLIGHT);
    dust(kit, x, y, 8, 0, 0, radius * 0.6);
    for (let i = 0; i < 46; i++) {
      const angle = i * 2.39996;
      const reach = Math.sqrt((i + 0.5) / 46) * radius;
      flame(kit, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 1.7, NIGHT_FLAME);
    }
    // Black light keeps pouring from the ring of the beast until it closes its wings.
    kit.run(0.6, (age) => {
      const from = actor.model.socket('muzzle', kit.spot);
      const left = 1 - age;
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + age * 3;
        kit.streaks.add(
          from.x,
          from.y,
          from.z,
          x + Math.cos(angle) * radius * 0.5,
          0.2,
          -y + Math.sin(angle) * radius * 0.5,
          0.9 * left,
          [1.1 * left, 0.5 * left, 2.6 * left, left],
        );
      }
    });
    kit.shake(0.3, actor.id, x, y);
  },
};
