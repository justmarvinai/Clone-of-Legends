/** Lanterns and Snuffers: where the team wants to see, and where nobody should see it. */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { use } from './fight.ts';

/** Two Lanterns closer than this see the same things. */
const APART = 11;
const THROW = 6;

export interface Place {
  x: number;
  y: number;
}

const places = new WeakMap<object, Place[]>();

/** Tall grass and crossings between the lanes, and the hollows of the giants. */
function placesOf({ map }: World): Place[] {
  let list = places.get(map);
  if (list) return list;
  list = [];
  for (const { points } of map.brush ?? []) {
    const last = points.length - 2;
    const spot = { x: (points[0] + points[last]) / 2, y: (points[1] + points[last + 1]) / 2 };
    // The outer rims of the lanes tell little, the land between them tells who is coming.
    if (Math.abs(spot.x) < 58 && Math.abs(spot.y) < 58) list.push(spot);
  }
  for (const { x, y } of map.match?.hollows ?? []) list.push({ x: x * 1.4, y: y * 0.86 });
  places.set(map, list);
  return list;
}

const isLantern = ({ def }: Unit) => def.id.startsWith('lantern.');

/** Seconds until the next giant arrives in one of the hollows, or is already there. */
function untilGiant(world: World): number {
  const { match, time } = world;
  if (!match) return Infinity;
  const { colossus, eclipse } = match;
  const next = Math.min(
    colossus.unit ? time : colossus.nextAt,
    eclipse.unit ? time : eclipse.announced ? eclipse.nextAt : Infinity,
  );
  return Math.max(0, next - time);
}

/** The best place for a Lantern this bot could reach, with how much it is worth. */
export function findWard(world: World, bot: Bot): (Place & { score: number }) | null {
  const { hero, unit, team, skill } = bot;
  if (world.time < bot.lanternAt || hero.lanterns.charges <= 0 || world.time < 45) return null;
  if (skill.macro === 0 && hero.role !== 'support') return null;
  const watcher = hero.role === 'support' || (hero.role === 'wild' && skill.macro >= 1);
  const reach = watcher ? (skill.macro >= 2 ? 34 : 24) : 13;
  const giants = untilGiant(world) < 70 && skill.macro >= 2;
  const own = Math.sign(world.map.match!.hearths[team.senses.team].x);
  let best: (Place & { score: number }) | null = null;
  for (const place of placesOf(world)) {
    const gap = hypot(place.x - unit.x, place.y - unit.y);
    if (gap > reach) continue;
    if (team.senses.allies.some((ally) => isLantern(ally) && near(ally, place, APART))) continue;
    if (team.bots.some((other) => other !== bot && other.job.kind === 'ward' && near(other.job, place, 6)))
      continue;
    if (skill.macro > 0 && team.influence.risk(place.x, place.y, bot.unit) > 0.5) continue;
    // Deep in enemy land it only helps those who know what to do with it.
    const deep = -place.x * own;
    if (deep > (skill.macro >= 2 ? 40 : 22)) continue;
    const middle = giants && Math.abs(place.x) < 18 ? 8 : 0;
    const score = (watcher ? 44 : 41) - gap * 0.35 + middle - Math.max(0, -deep - 25) * 0.4;
    if (!best || score > best.score) best = { ...place, score };
  }
  return best;
}

const near = (a: Place, b: Place, range: number) => hypot(a.x - b.x, a.y - b.y) < range;

/** Walks there and puts it down. */
export function putWard(world: World, bot: Bot, { x, y }: Place): void {
  bot.doing = 'ward';
  if (bot.distanceTo({ x, y }) > THROW) {
    bot.walk(world, x, y, 1);
    return;
  }
  if (!bot.cast(world, 'L', x, y)) return;
  bot.lanternAt = world.time + (bot.hero.role === 'support' ? 12 : 25);
  bot.planAt = 0;
}

/** Breaks what the enemy uses to look at us, when it stands in the way anyway. */
export function breakWards(world: World, bot: Bot): boolean {
  const { unit, team } = bot;
  const post = team.senses.enemies.find(
    (other) =>
      other.def.kind === 'ward' &&
      bot.distanceTo(other) < unit.stats.range + 3 &&
      (bot.skill.macro > 0 || bot.distanceTo(other) < unit.stats.range + 1),
  );
  if (!post) return false;
  if (post.guarded) {
    // A barrow does not mind blows. Feet do it, but nobody makes a detour with somebody waiting around the corner.
    if (team.influence.risk(post.x, post.y, unit) > 0.5) return false;
    bot.doing = 'trample';
    if (bot.distanceTo(post) > 0.6) bot.walk(world, post.x, post.y, 0.4);
    return true;
  }
  bot.doing = 'break ward';
  bot.attack(world, post);
  return true;
}

/** Before a giant is fought, the eyes around it go out. */
export function snuff(world: World, bot: Bot, x: number, y: number): boolean {
  if (bot.skill.macro < 1 || bot.distanceTo({ x, y }) > 9) return false;
  const dark = bot.team.senses.allies.some(
    ({ def, x: sx, y: sy }) => def.id.startsWith('snuffer.') && hypot(sx - x, sy - y) < 9,
  );
  return !dark && use(world, bot, 'item.snuffer', x, y);
}
