import type { TeamId } from '../core/constants.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { insideZone } from './zones.ts';

/** Whether a team currently sees a unit. Concealing zones only reveal units to enemies who are inside too. */
export function canSee(world: World, team: TeamId, unit: Unit): boolean {
  if (unit.team === team) return true;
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
