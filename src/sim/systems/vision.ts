import type { TeamId } from '../core/constants.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { insideZone } from './zones.ts';

/** Ticks between two looks around. Ten times per second is faster than anybody notices. */
const LOOK_EVERY = 6;
export const SIGHT = { champion: 13, minion: 9, structure: 12, monster: 7, training: 9 } as const;

/** Whether a team currently sees a unit. Concealing zones only reveal units to enemies who are inside too. */
export function canSee(world: World, team: TeamId, unit: Unit): boolean {
  if (unit.team === team) return true;
  if (world.map.fog && !unit.seen[team]) return false;
  for (const zone of world.zones) {
    if (!zone.hides || !insideZone(zone, unit)) continue;
    let found = false;
    for (const other of world.units) {
      if (other.team === team && other.alive && insideZone(zone, other)) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

/** On maps with fog a team sees what is near its own units. Structures stay known. */
export function updateVision(world: World): void {
  if (!world.map.fog || world.tick % LOOK_EVERY !== 0) return;
  for (const unit of world.units) {
    for (const team of [0, 1] as const) {
      if (unit.team === team) continue;
      unit.seen[team] = unit.def.kind === 'structure' || isNear(world, team, unit);
    }
  }
}

function isNear(world: World, team: TeamId, unit: Unit): boolean {
  for (const other of world.units) {
    if (other.team !== team || !other.alive) continue;
    const dx = other.x - unit.x;
    const dy = other.y - unit.y;
    const reach = SIGHT[other.def.kind] + unit.def.radius;
    if (dx * dx + dy * dy < reach * reach) return true;
  }
  return false;
}
