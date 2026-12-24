import type { ZoneView } from '../../game/snapshots.ts';
import { viewer } from '../viewer.ts';
import { GHOST, guardRing, raiseTombs } from './champions/dunmarrow.ts';
import { fillWithSmoke } from './champions/juno.ts';
import { spreadDark } from './champions/kessrith.ts';
import { fallingCoin, HEADS, TAILS } from './champions/nim.ts';
import { fallingDot } from './champions/vespera.ts';
import { type EffectKit, rand } from './kit.ts';
import { EMBER, GOLD, INKLIGHT } from './looks.ts';
import type { Rgba } from './particles.ts';
import { flame, motes } from './shapes.ts';

/** How an area on the ground looks while it lasts. The rim always lies exactly on its border. */
interface AreaLook {
  rim: Rgba;
  /** Runs once, when the area comes into view. */
  open?: (kit: EffectKit, zone: ZoneView) => void;
  frame?: (kit: EffectKit, zone: ZoneView, dt: number) => void;
  /** Something falls here: it is drawn until the last moment. */
  falls?: boolean;
}

const FOE: Rgba = [1.9, 0.4, 0.2, 0.9];

function burn(kit: EffectKit, { x, y, radius }: ZoneView, dt: number): void {
  kit.decals.add(2, x, y, radius * 1.3, radius * 1.3, 0, [0.7, 0.22, 0.05, 0.5]);
  for (let due = dt * 13 * radius * radius; due > 0; due--) {
    if (due < 1 && Math.random() > due) break;
    const angle = rand(0, Math.PI * 2);
    const reach = Math.sqrt(Math.random()) * radius * 0.92;
    flame(kit, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.8);
  }
}

const areas: Record<string, AreaLook> = {
  'juno.censer': {
    rim: [1.3, 1.1, 0.8, 0.85],
    open: (kit, { x, y, radius, remaining }) => fillWithSmoke(kit, x, y, radius, remaining),
  },
  'kessrith.dark': { rim: [1.5, 0.9, 0.35, 0.7], frame: spreadDark },
  'vespera.stop': { rim: INKLIGHT, frame: fallingDot, falls: true },
  'nim.call_heads': { rim: HEADS, frame: fallingCoin, falls: true },
  'nim.call_tails': { rim: TAILS, frame: fallingCoin, falls: true },
  'nim.call_both': { rim: HEADS, frame: fallingCoin, falls: true },
  'dunmarrow.ring': { rim: GHOST, open: raiseTombs, frame: guardRing },
  'item.umbrella': {
    rim: [1.9, 1.5, 0.8, 0.9],
    frame: (kit, { x, y, radius }, dt) => motes(kit, x, y, radius * 0.95, 26, dt, GOLD, 0.7),
  },
  'item.kettle': {
    rim: [1.5, 1.2, 0.8, 0.5],
    frame: (kit, { x, y }, dt) => {
      if (Math.random() > dt * 7) return;
      kit.emit({
        x: x + rand(-0.12, 0.12),
        y: 1.35,
        z: -y,
        vx: rand(-0.1, 0.35),
        vy: rand(0.7, 1.1),
        life: rand(1, 1.6),
        from: 0.18,
        to: rand(0.6, 0.9),
        color: [0.95, 0.92, 0.88, 0.34],
        drag: 0.6,
        shape: 1,
      });
    },
  },
  'item.embers': { rim: EMBER, frame: burn },
  'talisman.cinder': { rim: EMBER, frame: burn },
  'talisman.waygate': {
    rim: GOLD,
    frame: (kit, { x, y, radius }, dt) => motes(kit, x, y, radius, 24, dt, GOLD, 1.6),
  },
};

const LANE = 'talisman.slipstream';
/** Length and width of the lane of wind, see src/content/talismans/ground.ts. */
const LANE_LENGTH = 16;
const LANE_WIDTH = 4.4;

/** Draws every area on the ground: smoke, fire, shelter, wind. */
export class Areas {
  private readonly open = new Set<number>();
  private readonly shown = new Set<number>();

  update(kit: EffectKit, zones: readonly ZoneView[], count: number, dt: number): void {
    this.shown.clear();
    for (let i = 0; i < count; i++) {
      const zone = zones[i];
      const { id, visual, x, y, radius, remaining } = zone;
      this.shown.add(id);
      if (visual === LANE) {
        this.lane(kit, zones, i, count, dt);
        continue;
      }
      const look = areas[visual];
      const first = !this.open.has(id);
      if (first) {
        this.open.add(id);
        look?.open?.(kit, zone);
      }
      const rim = zone.team === viewer.team ? (look?.rim ?? GOLD) : FOE;
      const alpha = rim[3] * Math.min(1, remaining * 1.8);
      kit.decals.ring(x, y, radius, [rim[0], rim[1], rim[2], alpha], 0.06, 0.1);
      if (dt > 0 && (remaining > 0.3 || look?.falls)) look?.frame?.(kit, zone, dt);
    }
    for (const id of this.open) if (!this.shown.has(id)) this.open.delete(id);
  }

  /** Three areas in a row stand for one lane. The middle one draws all of it. */
  private lane(kit: EffectKit, zones: readonly ZoneView[], i: number, count: number, dt: number): void {
    const { id, x, y, team, remaining } = zones[i];
    const near = (other: ZoneView | undefined) =>
      other?.visual === LANE && other.team === team && Math.abs(other.id - id) === 1;
    const next = i + 1 < count && near(zones[i + 1]) ? zones[i + 1] : undefined;
    const last = i > 0 && near(zones[i - 1]) ? zones[i - 1] : undefined;
    if (!next || !last) return;
    const length = Math.hypot(next.x - last.x, next.y - last.y) || 1;
    const dirX = (next.x - last.x) / length;
    const dirY = (next.y - last.y) / length;
    const own = team === viewer.team;
    const alpha = Math.min(1, remaining * 1.5) * 0.42;
    const color: Rgba = own ? [0.7, 1.3, 1.3, alpha] : [1.5, 0.5, 0.35, alpha];
    kit.decals.box(x, y, dirX, dirY, LANE_LENGTH + LANE_WIDTH * 0.5, LANE_WIDTH, color);
    if (remaining < 0.4) return;
    for (let due = dt * 90; due > 0; due--) {
      if (due < 1 && Math.random() > due) break;
      const along = rand(-0.5, 0.3) * LANE_LENGTH;
      const across = rand(-0.5, 0.5) * LANE_WIDTH;
      const speed = rand(11, 17);
      kit.emit({
        x: x + dirX * along - dirY * across,
        y: rand(0.2, 1.9),
        z: -(y + dirY * along + dirX * across),
        vx: dirX * speed,
        vz: -dirY * speed,
        life: rand(0.25, 0.45),
        from: 0.06,
        to: 0.16,
        color: [1.2, 1.7, 1.7, 0.8],
        fade: [0.5, 0.9, 0.9, 0],
        shape: 2,
        glow: 1,
      });
    }
  }
}
