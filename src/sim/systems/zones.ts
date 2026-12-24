import { hypot } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';

export interface Zone {
  id: number;
  visual: string;
  source: Unit;
  x: number;
  y: number;
  radius: number;
  startsAt: number;
  until: number;
  /** Units inside can only be seen from inside. */
  hides: boolean;
  /** Darkness: friends of the source inside are only seen from this close. 0 for zones with light. */
  shade: number;
  /** Enemies who touch the border are thrown back. The rule itself is in `tick`, this tells bots about it. */
  fence: boolean;
  tick: ZoneHook | null;
}

export type ZoneHook = (world: World, zone: Zone) => void;

export interface ZoneOptions {
  visual: string;
  x: number;
  y: number;
  radius: number;
  duration: number;
  hides?: boolean;
  shade?: number;
  fence?: boolean;
  /** Runs every tick while the zone lasts. */
  tick?: ZoneHook;
}

export function createZone(world: World, source: Unit, options: ZoneOptions): Zone {
  const zone: Zone = {
    id: world.nextId(),
    visual: options.visual,
    source,
    x: options.x,
    y: options.y,
    radius: options.radius,
    startsAt: world.time,
    until: world.time + options.duration,
    hides: options.hides ?? false,
    shade: options.shade ?? 0,
    fence: options.fence ?? false,
    tick: options.tick ?? null,
  };
  world.zones.push(zone);
  world.emit({
    type: 'zone',
    zone: zone.id,
    visual: zone.visual,
    x: zone.x,
    y: zone.y,
    radius: zone.radius,
    duration: options.duration,
  });
  return zone;
}

export function insideZone(zone: Zone, unit: Unit): boolean {
  return hypot(unit.x - zone.x, unit.y - zone.y) <= zone.radius;
}

export function updateZones(world: World): void {
  const { zones } = world;
  for (let i = zones.length - 1; i >= 0; i--) {
    if (zones[i].until <= world.time) zones.splice(i, 1);
    else zones[i].tick?.(world, zones[i]);
  }
}
