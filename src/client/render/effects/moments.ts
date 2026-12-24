import type { SimEvent } from '../../../sim/core/events.ts';
import type { UnitActors } from '../units/views.ts';
import { debris, depart, dust } from './bursts.ts';
import { type EffectKit, rand } from './kit.ts';
import { DAYLIGHT, DUST, NIGHTLIGHT } from './looks.ts';
import type { Rgba } from './particles.ts';
import { column, ringOf } from './shapes.ts';

/** Big moments of a match: structures that fall or come back, giants that appear and go. */

/** Distance at which these moments still shake the camera. */
const FAR = 24;
const MASONRY: Rgba = [0.62, 0.55, 0.48, 1];
const lightOf = (team: number): Rgba => (team === 0 ? DAYLIGHT : NIGHTLIGHT);

/** Clouds of dust that roll away from something heavy that comes down. */
function cloud(kit: EffectKit, x: number, y: number, radius: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const push = rand(0.6, 2.4) * radius;
    kit.emit({
      x: x + Math.cos(angle) * radius * 0.5,
      y: rand(0.2, 1.6),
      z: -y + Math.sin(angle) * radius * 0.5,
      vx: Math.cos(angle) * push,
      vy: rand(0.3, 1.8),
      vz: Math.sin(angle) * push,
      life: rand(0.9, 1.9),
      from: 0.9,
      to: rand(2.2, 3.8),
      color: DUST,
      drag: 1.8,
      shape: 1,
    });
  }
}

function collapse(kit: EffectKit, x: number, y: number, height: number, color: Rgba): void {
  // The orb bursts first, the walls follow.
  kit.emit({ x, y: height, z: -y, life: 0.4, from: 9, to: 3, color, shape: 4, glow: 1 });
  kit.wave(x, y, 6.5, 0.7, color);
  ringOf(kit, x, y, 4, 26, color);
  kit.shake(0.35, 0, x, y, FAR);
  let due = 0;
  kit.run(1.5, (age, dt) => {
    for (due += dt * 26; due >= 1; due--) {
      debris(kit, x + rand(-1.4, 1.4), y + rand(-1.4, 1.4), 2, MASONRY, 1.1);
      if (Math.random() < 0.55) cloud(kit, x, y, 1.6, 1);
    }
    if (age > 0.9) return;
    kit.emit({
      x: x + rand(-1, 1),
      y: height * (1 - age) + rand(-0.5, 0.5),
      z: -y + rand(-1, 1),
      vy: 2,
      life: 0.6,
      from: 0.16,
      to: 0.03,
      color,
      glow: 1,
    });
  });
  // The heavy part hits the ground at the end of the fall.
  kit.after(1.15, () => {
    kit.shake(0.5, 0, x, y, FAR);
    kit.cracks(x, y, 4.2, 5);
    kit.wave(x, y, 5, 0.5, [1.4, 1.1, 0.8, 0.9]);
    cloud(kit, x, y, 2.4, 34);
    debris(kit, x, y, 26, MASONRY, 1.5);
  });
}

/** The end of the match: the well gives all of its light away at once. */
function drain(kit: EffectKit, x: number, y: number, color: Rgba): void {
  kit.shake(0.6, 0, x, y, FAR);
  for (let i = 0; i < 4; i++) {
    kit.after(i * 0.45, () => {
      kit.wave(x, y, 7 + i * 4, 1.1, color);
      ringOf(kit, x, y, 6, 30, color);
    });
  }
  column(kit, x, y, 3, 22, 3.2, color);
  kit.run(3, (_age, dt) => {
    if (Math.random() < dt * 40) depart(kit, x + rand(-2, 2), y + rand(-2, 2), 3, color);
  });
}

export function showMoment(kit: EffectKit, actors: UnitActors, event: SimEvent): void {
  switch (event.type) {
    case 'fallen': {
      const actor = actors.get(event.unit);
      if (!actor) return;
      const { x, y } = actor.view;
      const light = lightOf(event.team);
      if (event.def.startsWith('tower')) collapse(kit, x, y, actor.def.height, light);
      else if (event.def.startsWith('daywell')) drain(kit, x, y, light);
      else {
        kit.wave(x, y, 6, 0.8, light);
        column(kit, x, y, 1.4, 14, 1.1, light);
        debris(kit, x, y, 24, MASONRY, 1.2);
        kit.shake(0.35, 0, x, y, FAR);
      }
      break;
    }
    case 'relit': {
      const actor = actors.get(event.unit);
      if (!actor) return;
      const { x, y } = actor.view;
      column(kit, x, y, 1.4, 16, 1.6, lightOf(event.team));
      kit.wave(x, y, 5, 0.8, lightOf(event.team));
      break;
    }
    case 'news': {
      const { news, x, y, team } = event;
      if (news === 'colossusUp' || news === 'siegebackUp') {
        kit.cracks(x, y, 4.5, 5);
        cloud(kit, x, y, 3, 30);
        debris(kit, x, y, 24, MASONRY, 1.4);
        kit.shake(0.4, 0, x, y, FAR);
      } else if (news === 'eclipseUp') {
        kit.stain(x, y, 8, 6, [0.03, 0.01, 0.06, 0.8]);
        kit.wave(x, y, 11, 1.2, NIGHTLIGHT);
        column(kit, x, y, 3, 20, 2.4, NIGHTLIGHT);
      } else if (news === 'colossusDown' || news === 'eclipseDown' || news === 'siegebackDown') {
        const light = lightOf(team);
        column(kit, x, y, 2.4, 18, 2, light);
        kit.wave(x, y, 9, 0.9, light);
        cloud(kit, x, y, 3, 26);
        dust(kit, x, y, 20, 0, 0, 3);
      }
      break;
    }
  }
}
