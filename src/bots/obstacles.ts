/** What champions put in the way for a moment: plates that stop shots, and rings that throw everybody back. */
import { hypot, segmentDistance } from '../sim/core/math.ts';
import type { World } from '../sim/core/world.ts';
import { screenBetween } from '../sim/systems/barriers.ts';
import type { Zone } from '../sim/systems/zones.ts';
import type { Bot } from './bot.ts';

/** Room between a body and the border of a ring. */
const ROOM = 1.1;

/** Beginners run into everything. Others need a moment to see it. */
const sees = (world: World, { skill }: Bot, since: number) =>
  skill.combos > 0 && world.time - since >= skill.reaction;

/** Whether a shot at this place would end at a plate the bot has noticed. */
export function isScreened(world: World, bot: Bot, x: number, y: number): boolean {
  const { unit } = bot;
  if (world.barriers.length === 0) return false;
  const screen = screenBetween(world, unit.team, unit.x, unit.y, x, y);
  return screen !== null && sees(world, bot, screen.since);
}

/** The closest place with a free shot past one end of the plate. */
export function pastScreen(world: World, bot: Bot, x: number, y: number): { x: number; y: number } | null {
  const { unit } = bot;
  const screen = screenBetween(world, unit.team, unit.x, unit.y, x, y);
  if (!screen) return null;
  let best: { x: number; y: number } | null = null;
  let shortest = Infinity;
  for (const side of [1, -1]) {
    const reach = side * (screen.half + 0.5);
    // Everywhere on the line from the target past the end of the plate the shot is free.
    let lineX = screen.x - screen.dirY * reach - x;
    let lineY = screen.y + screen.dirX * reach - y;
    const length = hypot(lineX, lineY) || 1;
    lineX /= length;
    lineY /= length;
    const far = Math.max(length, (unit.x - x) * lineX + (unit.y - y) * lineY);
    const spot = { x: x + lineX * far, y: y + lineY * far };
    const walk = hypot(spot.x - unit.x, spot.y - unit.y);
    if (walk >= shortest || !world.grid.walkable(spot.x, spot.y, unit.def.radius)) continue;
    best = spot;
    shortest = walk;
  }
  return best;
}

function fenceAhead(world: World, bot: Bot, x: number, y: number): Zone | null {
  const { unit } = bot;
  for (const zone of world.zones) {
    if (!zone.fence || zone.source.team === unit.team || !sees(world, bot, zone.startsAt)) continue;
    const inside = hypot(unit.x - zone.x, unit.y - zone.y) < zone.radius;
    const crosses = inside
      ? hypot(x - zone.x, y - zone.y) > zone.radius - ROOM - unit.def.radius
      : segmentDistance(zone.x, zone.y, unit.x, unit.y, x, y) < zone.radius + ROOM + unit.def.radius;
    if (crosses) return zone;
  }
  return null;
}

/** Whether the way there leads through the border of a ring. */
export function isFencedOff(world: World, bot: Bot, x: number, y: number): boolean {
  return fenceAhead(world, bot, x, y) !== null;
}

/** The place itself, or one on this side of a ring that would throw the bot back. */
export function thisSide(world: World, bot: Bot, x: number, y: number): { x: number; y: number } {
  const zone = fenceAhead(world, bot, x, y);
  if (!zone) return { x, y };
  const { unit } = bot;
  const gap = hypot(unit.x - zone.x, unit.y - zone.y) || 1;
  const wanted = Math.atan2(y - zone.y, x - zone.x);
  if (gap < zone.radius) return on(zone, wanted, zone.radius - ROOM - unit.def.radius);
  // Around the outside, a piece at a time.
  const now = Math.atan2(unit.y - zone.y, unit.x - zone.x);
  let turn = wanted - now;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  return on(zone, now + Math.max(-0.7, Math.min(0.7, turn)), zone.radius + ROOM + unit.def.radius + 0.5);
}

function on({ x, y }: Zone, angle: number, radius: number): { x: number; y: number } {
  return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
}
