import { ABILITY_SLOTS, FLAG } from '../../../worker/protocol.ts';
import type { UnitActor } from '../units/views.ts';
import { debris, dust, sparkle } from './bursts.ts';
import { type EffectKit, type EffectScript, rand } from './kit.ts';
import { DAYLIGHT, EMBER, GOLD, NIGHTLIGHT } from './looks.ts';
import type { Rgba } from './particles.ts';
import { column, FLAME, flame, motes, ringOf } from './shapes.ts';

/** Effects of everything that every champion can own: Talismans, items, Oaths, the way home. */

const BREATH: Rgba = [1.1, 2.2, 0.9, 1];
const STONE: Rgba = [0.62, 0.58, 0.52, 1];
const WIND: Rgba = [1.3, 1.9, 1.9, 0.8];

/** Slot of the way home, see `common.recall`. */
const HOME = ABILITY_SLOTS.indexOf('B');

const teamLight = ({ view }: UnitActor): Rgba => (view.team === 0 ? DAYLIGHT : NIGHTLIGHT);

function wall(kit: EffectKit, actor: UnitActor, radius: number): void {
  const { x, y } = actor.view;
  kit.wave(x, y, radius * 1.05, 0.45, [1.9, 1.5, 1, 1]);
  kit.cracks(x, y, radius * 0.8, 1.6);
  ringOf(kit, x, y, radius, 26, STONE, 5);
  dust(kit, x, y, 16, 0, 0, radius * 0.4);
  kit.shake(0.16, actor.id, x, y);
}

export const gearEffects: Required<Pick<EffectScript, 'casts' | 'bursts'>> = {
  casts: {
    'common.recall': (kit, actor) => {
      const { x, y } = actor.view;
      column(kit, x, y, 1.1, 7, 0.7, teamLight(actor));
      kit.wave(x, y, 2.6, 0.5, teamLight(actor));
    },
    'common.lantern': (kit, _actor, { x, y }) => {
      kit.wave(x, y, 1.3, 0.35, GOLD);
      motes(kit, x, y, 0.5, 10, 1, GOLD);
    },
    'talisman.cinder_trail': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 1.8, 0.35, EMBER);
      for (let i = 0; i < 14; i++) flame(kit, x + rand(-0.6, 0.6), y + rand(-0.6, 0.6));
    },
    'talisman.shared_breath': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 3, 0.6, BREATH);
      kit.wave(x, y, 2.2, 0.75, [0.7, 1.4, 0.6, 0.8]);
      motes(kit, x, y, 1.1, 30, 1, BREATH, 1.8);
    },
    'talisman.stoneskin': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 1.7, 0.3, [1.8, 1.5, 1.1, 0.9]);
      debris(kit, x, y, 12, STONE, 0.7);
      dust(kit, x, y, 8, 0, 0, 0.6);
    },
    'talisman.slipstream': (kit, _actor, { x, y, dirX, dirY }) => {
      kit.wave(x, y, 2.6, 0.4, WIND);
      dust(kit, x, y, 10, dirX * 3, dirY * 3, 0.9);
    },
    'talisman.unbind': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 1.9, 0.3, [2.2, 2.2, 2.4, 1]);
      ringOf(kit, x, y, 1.6, 18, [2.2, 2.1, 2.4, 1]);
      sparkle(kit, x, y, [2, 2, 2.4, 1]);
    },
    'talisman.waygate': (kit, _actor, { x, y }) => {
      kit.wave(x, y, 2.2, 0.5, GOLD);
      sparkle(kit, x, y);
    },
    'item.glowroot': (kit, actor) => motes(kit, actor.view.x, actor.view.y, 0.5, 22, 1, BREATH, 1.4),
    'item.snuffer': (kit, _actor, { x, y }) => kit.wave(x, y, 1.6, 0.4, [1.6, 0.8, 2.4, 0.9]),
    'item.shared_umbrella': (kit, actor) => {
      kit.wave(actor.view.x, actor.view.y, 4.2, 0.4, [2, 1.6, 0.9, 0.9]);
    },
    'item.pilgrims_kettle': (kit, _actor, { x, y }) => {
      dust(kit, x, y, 6, 0, 0, 0.4);
      kit.wave(x, y, 1.6, 0.35, [1.6, 1.3, 0.9, 0.8]);
    },
    'item.folding_screen': (kit, actor, { dirX, dirY }) => {
      dust(kit, actor.view.x + dirX * 1.3, actor.view.y + dirY * 1.3, 10, dirX, dirY, 1.2);
    },
    'item.tether_knot': (kit, actor) => {
      const { x, y } = actor.view;
      kit.wave(x, y, 1.6, 0.4, GOLD);
      ringOf(kit, x, y, 1.4, 14, GOLD);
    },
    'item.marchers_drum': (kit, actor) => {
      const { x, y } = actor.view;
      for (let i = 0; i < 3; i++) {
        kit.wave(x, y, 3 + i * 1.3, 0.4 + i * 0.14, [2, 1.3 - i * 0.2, 0.6, 1 - i * 0.25]);
      }
      kit.shake(0.05, actor.id, x, y);
    },
  },
  bursts: {
    'buff.hearthwind': (kit, actor, { x, y, dirX, dirY }) => {
      const side = rand(-0.5, 0.5);
      dust(kit, x - dirX * 0.4, y - dirY * 0.4, 2, -dirX * 2, -dirY * 2, 0.4);
      motes(kit, x - dirY * side, y + dirX * side, 0.35, 2, 1, teamLight(actor), 0.9);
    },
    'item.thorns': (kit, actor, { x, y, radius }) => {
      kit.wave(x, y, radius * 1.05, 0.32, [1, 1.7, 0.6, 0.9]);
      ringOf(kit, x, y, radius, 34, [0.42, 0.5, 0.2, 1], 3);
      ringOf(kit, x, y, radius, 14, [1.1, 2, 0.6, 1]);
      kit.shake(0.05, actor.id, x, y);
    },
    'oath.match': (kit, _actor, { x, y, radius }) => {
      kit.emit({ x, y: 1.3, z: -y, life: 0.16, from: 3.4, to: 1.8, color: FLAME, shape: 4, glow: 1 });
      kit.wave(x, y, radius * 1.05, 0.35, EMBER);
      ringOf(kit, x, y, radius, 22, EMBER);
      for (let i = 0; i < 10; i++) flame(kit, x + rand(-0.9, 0.9), y + rand(-0.9, 0.9), 1.1);
    },
    'oath.wall': (kit, actor, { radius }) => wall(kit, actor, radius),
  },
};

/** Things that go on while a champion does something every champion can do. */
export function gearFrame(kit: EffectKit, actor: UnitActor, dt: number): void {
  const { view } = actor;
  if (!(view.flags & FLAG.channel)) return;
  const { x, y, progress } = view;
  const color = teamLight(actor);
  if (view.castSlot === HOME) {
    // The mark closes like the hand of a clock, and more and more light rises out of it.
    kit.decals.ring(x, y, 1.5, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.6, 0.9], 0.06, 0.12);
    kit.decals.cone(
      x,
      y,
      Math.cos(kit.time * 0.9),
      Math.sin(kit.time * 0.9),
      1.5,
      Math.max(0.05, progress * Math.PI * 1.98),
      [color[0] * 0.35, color[1] * 0.35, color[2] * 0.35, 0.7],
    );
    motes(kit, x, y, 1.4, 12 + progress * 60, dt, color, 1.2 + progress * 2);
    return;
  }
  kit.decals.ring(x, y, 1.3, [2, 1.4, 0.6, 0.9], 0.06, 0.1 + progress * 0.3);
  motes(kit, x, y, 1.2, 20 + progress * 30, dt, GOLD, 1.6);
}
