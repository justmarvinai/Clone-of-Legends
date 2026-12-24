import { LINK, warmGlow } from '../../../../content/champions/oona/lamps.ts';
import { FLAG } from '../../../../worker/protocol.ts';
import type { UnitActor } from '../../units/views.ts';
import { viewer } from '../../viewer.ts';
import { type BurstEvent, championAt, type EffectKit, type EffectScript, rand } from '../kit.ts';
import { CANDLE } from '../looks.ts';
import type { Rgba } from '../particles.ts';
import { column, flame, motes, ringOf } from '../shapes.ts';

const { radius: WARM, lineWidth: WIDE } = warmGlow.values;
/** Paper lights on the garlands. */
const COLORS: readonly Rgba[] = [CANDLE, [2.6, 0.7, 0.7, 1], [0.8, 1.9, 1.5, 1], [2.4, 1.9, 0.8, 1]];
const FOE: Rgba = [1.8, 0.45, 0.25, 1];

/** Something small and bright at a spot in the air. */
function gleam(kit: EffectKit, x: number, y: number, z: number, size: number, color: Rgba): void {
  kit.emit({ x, y, z, life: 0.18, from: size, to: size * 0.5, color, shape: 4, glow: 1 });
  kit.emit({
    x,
    y,
    z,
    life: 0.24,
    from: size * 0.5,
    to: size * 1.3,
    color: [color[0] * 0.35, color[1] * 0.35, color[2] * 0.35, 0.7],
    glow: 1,
  });
}

/** E: a flame flies over, and closes around whoever it is meant for. */
function cup(kit: EffectKit, actor: UnitActor, { x, y }: BurstEvent, bright: boolean): void {
  const from = actor.model.socket('chest', kit.spot);
  const [startX, startZ, height] = [from.x, from.z, from.y];
  const friend = championAt(kit, x, y, 1 - actor.view.team, 2);
  kit.run(0.16, (age) => {
    const goalX = friend?.view.x ?? x;
    const goalY = friend?.view.y ?? y;
    const px = startX + (goalX - startX) * age;
    const pz = startZ + (-goalY - startZ) * age;
    gleam(kit, px, height + Math.sin(age * Math.PI) * 0.8, pz, 0.9, CANDLE);
  });
  kit.after(0.14, () => {
    const spot = friend?.view ?? { x, y };
    kit.wave(spot.x, spot.y, bright ? 2.2 : 1.5, 0.4, CANDLE);
    ringOf(kit, spot.x, spot.y, bright ? 1.8 : 1.2, bright ? 22 : 12, CANDLE);
    if (bright)
      for (let i = 0; i < 6; i++) flame(kit, spot.x + rand(-0.6, 0.6), spot.y + rand(-0.6, 0.6), 0.9);
  });
}

/** R: every light of hers flares up, with fireworks. The wave ends where the rules end. */
function festival(kit: EffectKit, actor: UnitActor, { x, y, radius }: BurstEvent): void {
  kit.wave(x, y, radius * 1.03, 0.6, CANDLE);
  kit.wave(x, y, radius * 0.7, 0.75, [2.2, 0.8, 0.6, 0.8]);
  column(kit, x, y, 1.3, 8, 0.9, CANDLE);
  ringOf(kit, x, y, radius, 26, CANDLE);
  motes(kit, x, y, radius * 0.9, 46, 1, CANDLE, 2);
  for (let i = 0; i < 3; i++) {
    const [px, py] = [x + rand(-2.2, 2.2), y + rand(-2.2, 2.2)];
    const height = rand(4.6, 6.4);
    const color = COLORS[(i + (actor.id % 3)) % COLORS.length];
    kit.after(0.12 + i * 0.13, () => rocket(kit, px, height, -py, color));
  }
  kit.shake(0.14, actor.id, x, y);
}

function rocket(kit: EffectKit, x: number, y: number, z: number, color: Rgba): void {
  gleam(kit, x, y, z, 2.6, color);
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.39996;
    const up = 1 - (2 * (i + 0.5)) / 26;
    const flat = Math.sqrt(1 - up * up);
    kit.emit({
      x,
      y,
      z,
      vx: Math.cos(turn) * flat * 8,
      vy: up * 8,
      vz: Math.sin(turn) * flat * 8,
      life: rand(0.5, 0.85),
      from: 0.12,
      to: 0.02,
      color,
      drag: 3.6,
      gravity: 5,
      shape: 2,
      glow: 1,
    });
  }
}

export const oonaEffects: EffectScript = {
  attack: (kit, actor) => {
    const { x, y, z } = actor.model.socket('muzzle', kit.spot);
    gleam(kit, x, y, z, 1.2, CANDLE);
  },
  casts: {
    'oona.flicker': (kit, actor) => {
      const { x, y, z } = actor.model.socket('muzzle', kit.spot);
      gleam(kit, x, y, z, 2.6, CANDLE);
    },
    'oona.light_the_way': (kit, _actor, { x, y }) => {
      kit.wave(x, y, 2, 0.45, CANDLE);
      motes(kit, x, y, 0.7, 16, 1, CANDLE, 1.6);
      kit.after(0.08, () => gleam(kit, x, 1.85, -y, 2.6, CANDLE));
    },
  },
  bursts: {
    'oona.relay': (kit, _actor, { x, y }) => {
      gleam(kit, x, 1.85, -y, 3.2, CANDLE);
      kit.wave(x, y, 1.8, 0.3, CANDLE);
      ringOf(kit, x, y, 1.5, 12, CANDLE);
    },
    'oona.cup': (kit, actor, event) => cup(kit, actor, event, false),
    'oona.cup_bright': (kit, actor, event) => cup(kit, actor, event, true),
    'oona.festival': festival,
  },
  frame: (kit, { model, view }, dt) => {
    // Sparks from the rack on her back.
    if (Math.random() > dt * 7) return;
    const { x, y, z } = model.socket('pack', kit.spot);
    kit.emit({
      x: x + rand(-0.4, 0.4),
      y: y + rand(-0.1, 0.4),
      z: z + rand(-0.4, 0.4),
      vx: rand(-0.3, 0.3) - Math.cos(view.facing) * 0.3,
      vy: rand(0.6, 1.5),
      vz: rand(-0.3, 0.3) + Math.sin(view.facing) * 0.3,
      life: rand(0.5, 1),
      from: 0.075,
      to: 0.02,
      color: CANDLE,
      glow: 1,
    });
  },
};

/** The lamps she leaves behind: a warm circle, and garlands between those that are close enough. */
export const lampEffects: EffectScript = {
  frame: (kit, actor, dt) => {
    const { view, id } = actor;
    const own = view.team === viewer.team;
    const color = own ? CANDLE : FOE;
    const beat = 0.9 + 0.1 * Math.sin(kit.time * 5 + id);
    kit.decals.add(2, view.x, view.y, WARM * 0.9, WARM * 0.9, 0, [
      color[0] * 0.16 * beat,
      color[1] * 0.16 * beat,
      color[2] * 0.16 * beat,
      0.9,
    ]);
    kit.decals.ring(view.x, view.y, WARM, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.6, 0.45], 0.05);
    kit.emit({
      x: view.x,
      y: 1.86,
      z: -view.y,
      life: 0.05,
      from: 1.9 * beat,
      to: 1.9 * beat,
      color: [CANDLE[0] * 0.4, CANDLE[1] * 0.4, CANDLE[2] * 0.4, 0.7],
      glow: 1,
    });
    motes(kit, view.x, view.y, WARM * 0.9, 2.5, dt, color, 0.6);
    for (const other of kit.actors.actors.values()) {
      if (other.id <= id || other.def !== actor.def || !other.seen || other.view.team !== view.team) continue;
      if (!(other.view.flags & FLAG.alive)) continue;
      if (Math.hypot(other.view.x - view.x, other.view.y - view.y) <= LINK) garland(kit, actor, other, color);
    }
  },
};

/** The way between two lamps. Friends who walk on it are faster, and it is as wide as in the rules. */
function garland(kit: EffectKit, a: UnitActor, b: UnitActor, color: Rgba): void {
  const [ax, ay, bx, by] = [a.view.x, a.view.y, b.view.x, b.view.y];
  const gap = Math.hypot(bx - ax, by - ay) || 1;
  const dirX = (bx - ax) / gap;
  const dirY = (by - ay) / gap;
  const { decals } = kit;
  decals.box((ax + bx) / 2, (ay + by) / 2, dirX, dirY, gap, WIDE * 2, [
    color[0] * 0.55,
    color[1] * 0.55,
    color[2] * 0.55,
    0.24,
  ]);
  const pieces = 8;
  const heightAt = (share: number) => 1.62 - 0.75 * 4 * share * (1 - share) * Math.min(1, gap / 6);
  for (let i = 0; i < pieces; i++) {
    const from = i / pieces;
    const to = (i + 1) / pieces;
    const at = (share: number) =>
      [ax + (bx - ax) * share, heightAt(share), -(ay + (by - ay) * share)] as const;
    const [x0, y0, z0] = at(from);
    const [x1, y1, z1] = at(to);
    kit.streaks.add(x0, y0, z0, x1, y1, z1, 0.05, [0.9, 0.6, 0.3, 0.6]);
    if (i === 0) continue;
    const light = COLORS[(i + a.id) % COLORS.length];
    const size = 0.42 + 0.06 * Math.sin(kit.time * 6 + i * 2);
    kit.emit({ x: x0, y: y0 - 0.12, z: z0, life: 0.05, from: size, to: size, color: light, glow: 1 });
  }
}
