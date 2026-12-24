import type { UnitActor } from '../../units/views.ts';
import { dust } from '../bursts.ts';
import {
  type BurstEvent,
  type CastEvent,
  championAt,
  type EffectKit,
  type EffectScript,
  rand,
} from '../kit.ts';
import { GOLD, STEEL, WAX } from '../looks.ts';
import type { Rgba } from '../particles.ts';
import { lance, papers, ringOf, splash } from '../shapes.ts';

/** Direction of the last thrust per champion, and when it was. The effect knows by itself when one counts more. */
const lastThrust = new Map<number, { angle: number; at: number }>();
/** Until when the blade glows after Interest. */
const keen = new Map<number, number>();

const LINE: Rgba = [2.2, 1.6, 0.7, 1];
const DARK_WAX: Rgba = [0.52, 0.05, 0.06, 0.95];

/** Q: the strip on the ground is exactly what the thrust strikes. */
function thrust(kit: EffectKit, actor: UnitActor, { ability, dirX, dirY }: CastEvent): void {
  const { x, y } = actor.view;
  const { values } = actor.def.abilities.Q!;
  const angle = Math.atan2(dirY, dirX);
  const last = lastThrust.get(actor.id);
  const open = last && kit.time - last.at < values.open[0];
  const turned = open ? Math.abs(Math.atan2(Math.sin(angle - last.angle), Math.cos(angle - last.angle))) : 0;
  const crossed = turned >= values.turn[0];
  lastThrust.set(actor.id, { angle, at: kit.time });
  if (!ability) return;
  const [range] = values.range;
  const color = crossed ? WAX : STEEL;
  kit.strip(x, y, dirX, dirY, range, values.width[0], 0.26, [
    color[0] * 0.8,
    color[1] * 0.8,
    color[2] * 0.8,
    0.8,
  ]);
  lance(kit, x, y, dirX, dirY, range, 1.35, crossed ? 1.1 : 0.8, 0.2, color);
  for (const side of [-0.42, 0.42]) {
    lance(kit, x - dirY * side, y + dirX * side, dirX, dirY, range * 0.82, 1.1, 0.24, 0.16, STEEL);
  }
  dust(kit, x, y, 5, -dirX, -dirY, 0.3);
  if (!crossed) return;
  // A red cross where the two ways meet.
  const tip = range * 0.75;
  kit.wave(x + dirX * tip, y + dirY * tip, 1.6, 0.3, WAX);
  papers(kit, x + dirX * tip, y + dirY * tip, 5, 0.8);
}

/** R: a seal comes down on somebody, and the claim stays between the two until it is settled. */
function foreclose(kit: EffectKit, actor: UnitActor, { x, y }: CastEvent): void {
  const target = championAt(kit, x, y, actor.view.team);
  const [spotX, spotY] = target ? [target.view.x, target.view.y] : [x, y];
  kit.wave(spotX, spotY, 3, 0.45, WAX);
  kit.stain(spotX, spotY, 1.5, 3.5, DARK_WAX);
  splash(kit, spotX, spotY, 16, DARK_WAX, 0.9, 1);
  papers(kit, spotX, spotY, 14, 1.3);
  kit.shake(0.2, actor.id, spotX, spotY);
  if (!target) return;
  const { duration } = actor.def.abilities.R!.values;
  let over = false;
  kit.run(duration[0], (age) => {
    const { view } = target;
    over ||= view.health <= 0 || actor.view.health <= 0;
    if (over || !target.seen || !actor.seen) return;
    const pulse = 0.65 + 0.35 * Math.sin(kit.time * 7);
    const left = Math.min(1, (1 - age) * 6);
    kit.decals.ring(view.x, view.y, 1.35, [WAX[0], WAX[1], WAX[2], 0.9 * left], 0.07, 0.05);
    // How much time is left, like a clock.
    kit.decals.cone(view.x, view.y, 0, 1, 1.35, Math.max(0.05, (1 - age) * 6.2), [
      1.3,
      0.2,
      0.16,
      0.22 * left,
    ]);
    const gap = Math.hypot(view.x - actor.view.x, view.y - actor.view.y);
    if (gap > 22) return;
    kit.streaks.add(actor.view.x, 1.2, -actor.view.y, view.x, 1.3, -view.y, 0.16, [
      WAX[0],
      WAX[1],
      WAX[2],
      0.5 * pulse * left,
    ]);
  });
}

/** Coins jump from the debtor to her. */
function collect(kit: EffectKit, actor: UnitActor, { x, y }: BurstEvent): void {
  const seconds = 0.34;
  for (let i = 0; i < 6; i++) {
    const goalX = actor.view.x + rand(-0.3, 0.3);
    const goalY = actor.view.y + rand(-0.3, 0.3);
    kit.emit({
      x,
      y: rand(1, 1.7),
      z: -y,
      vx: (goalX - x) / seconds,
      vy: rand(2, 4.4),
      vz: -(goalY - y) / seconds,
      delay: i * 0.02,
      life: seconds,
      from: 0.15,
      to: 0.09,
      color: GOLD,
      gravity: 15,
      glow: 1,
    });
  }
}

export const ysoldeEffects: EffectScript = {
  casts: {
    'ysolde.itemize': thrust,
    'ysolde.escrow': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 2.2, 0.4, LINE);
      papers(kit, x, y, 16, 1);
    },
    'ysolde.interest': (kit, actor) => {
      const { x, y } = actor.view;
      keen.set(actor.id, kit.time + actor.def.abilities.E!.values.duration[0]);
      kit.wave(x, y, 1.6, 0.28, GOLD);
      ringOf(kit, x, y, 1.3, 14, GOLD);
    },
    'ysolde.foreclosure': foreclose,
  },
  bursts: { 'ysolde.collect': collect },
  frame: (kit, actor, dt) => {
    const { view, model } = actor;
    const sharp = (keen.get(actor.id) ?? 0) > kit.time;
    if (view.action === 1 && view.progress > 0.4) actor.swing = 0.17;
    actor.swing -= dt;
    const tip = model.socket('muzzle', kit.spot);
    if (actor.swing > 0) kit.trails.feed(actor.id, tip, sharp ? GOLD : STEEL, sharp ? 0.45 : 0.3);
    if (sharp && Math.random() < dt * 26) {
      const at = { x: tip.x + rand(-0.1, 0.1), y: tip.y, z: tip.z + rand(-0.1, 0.1) };
      kit.emit({ ...at, vy: rand(0.3, 1.2), life: 0.35, from: 0.13, to: 0.02, color: GOLD, glow: 1 });
    }
    if (view.stance !== 1) return;
    // Lines of writing run around her: everything that comes in is written down.
    const floor = actor.floor + view.lift;
    for (let i = 0; i < 9; i++) {
      const turn = kit.time * (i % 2 ? 2.6 : -2.1) + i * 1.9;
      const height = floor + 0.35 + i * 0.27;
      const radius = 1.15 + 0.12 * Math.sin(i * 2.1);
      for (let k = 0; k < 3; k++) {
        const from = turn + k * 0.3;
        kit.streaks.add(
          view.x + Math.cos(from) * radius,
          height,
          -view.y + Math.sin(from) * radius,
          view.x + Math.cos(from + 0.24) * radius,
          height,
          -view.y + Math.sin(from + 0.24) * radius,
          0.12,
          [LINE[0], LINE[1], LINE[2], 0.45],
        );
      }
    }
    kit.decals.ring(view.x, view.y, 1.35, [LINE[0], LINE[1], LINE[2], 0.7], 0.04, 0.05);
  },
};
