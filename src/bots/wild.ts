/** The hunter: clears camps one after the other, looks for chances in the lanes, and hunts giants. */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { judge, use } from './fight.ts';
import { frontOf } from './front.ts';
import { TOWER_REACH } from './siege.ts';
import { snuff } from './wards.ts';

const MOVE_SPEED = 5.5;
/** Distances to the middle of the lane when hiding beside it. The first one with open ground around it is taken. */
const LURKING = [11, 8, 5, 0];
/** Damage of the Brand at a level. */
const brandOf = (level: number) => 450 + 40 * (level - 1);

/** Hits a monster with everything the champion has for it. */
export function hunt(world: World, bot: Bot, prey: Unit): void {
  const { unit, profile } = bot;
  const brand = brandOf(unit.level);
  const big = (prey.def.worth?.gold ?? 0) > 60;
  // Others may be waiting with the same idea: strike the moment it is enough.
  const enough = prey.health < brand && prey.health > brand * 0.3;
  if (big && enough && use(world, bot, 'talisman.brand', prey.x, prey.y, prey)) return;
  if (bot.distanceTo(prey) < 9 && profile.clear(bot.moment(world, prey, ALONE(unit)))) return;
  bot.attack(world, prey);
}

const ALONE = (unit: Unit) => ({ friends: [unit], foes: [], chances: 1 });

/** The camp that is worth the walk most: soon there, soon full. `cost` is in seconds. */
export function campCost(world: World, bot: Bot): { index: number; cost: number } {
  const { unit, team } = bot;
  const best = { index: -1, cost: 60 };
  const own = team.senses.team;
  world.match!.camps.forEach(({ spot }, i) => {
    const foreign = spot.side !== own;
    // Hunting on foreign ground is for those who know that its owner is elsewhere.
    if (
      foreign &&
      (bot.skill.macro < 3 || unit.level < 6 || bot.health < 0.6 || !isDeserted(world, bot, spot.x, spot.y))
    )
      return;
    // The player hunts here: every camp is theirs.
    if (team.humans.some(({ hero }) => hero?.role === 'wild')) return;
    const walk = (hypot(spot.x - unit.x, spot.y - unit.y) * 1.25) / MOVE_SPEED;
    const wait = Math.max(0, team.senses.campAt[i] - world.time - walk);
    const { buff } = world.match!.rules.camps[spot.camp];
    // Being a little early is fine, standing there for half a minute is not.
    const cost = walk + wait * 1.5 + Math.max(0, wait - 5) * 3 - (buff ? 5 : 0) + (foreign ? 8 : 0);
    if (cost >= best.cost) return;
    best.cost = cost;
    best.index = i;
  });
  return best;
}

/** Most of the others have just been seen, and nobody of them is close to this place. */
function isDeserted(world: World, { team, unit }: Bot, x: number, y: number): boolean {
  let known = 0;
  for (const { id, alive } of team.senses.rivals) {
    const memory = team.senses.memory.get(id);
    if (!alive) known++;
    else if (memory && world.time - memory.at < 6) {
      if (hypot(memory.x - x, memory.y - y) < 45) return false;
      known++;
    }
  }
  return known >= 4 && team.influence.risk(x, y, unit) < 0.3;
}

/** A lane in which an enemy stands far from home while a friend is close. */
export function findGank(world: World, bot: Bot): { foe: Unit; score: number } | null {
  const { unit, team, skill, hero } = bot;
  const hunter = hero.role === 'wild';
  if (!hunter && (skill.macro < 2 || hero.role === 'high' || hero.role === 'low')) return null;
  if (unit.level < (skill.macro === 0 ? 4 : 3) || bot.health < 0.55 || bot.mana < 0.35) return null;
  if (!hunter) {
    // Nobody leaves a wave alone at the own tower.
    const front = frontOf(world, team, bot.lane);
    if (front.enemyCount > 0 && front.enemy < front.home + 22) return null;
  }
  const reach = [34, 44, 54, 54][skill.macro];
  const { hearths } = world.map.match!;
  const own = hearths[team.senses.team];
  const theirs = hearths[team.senses.team === 0 ? 1 : 0];
  let best: { foe: Unit; score: number } | null = null;
  for (const foe of team.senses.enemyChampions) {
    const gap = bot.distanceTo(foe);
    if (gap >= reach) continue;
    // How far it has to run home: the longer, the better.
    const depth = hypot(foe.x - theirs.x, foe.y - theirs.y) - hypot(foe.x - own.x, foe.y - own.y);
    if (depth < -8) continue;
    const { friends, foes, chances } = judge(world, bot, foe.x, foe.y, 15);
    const others = friends.filter((friend) => friend !== unit).length;
    if (foes.length === 0 || (others === 0 && !hunter) || chances + bot.mood < 0.47) continue;
    const weak = 1 - foe.health / foe.stats.health;
    const score = 41 + (chances - 0.5) * 34 + weak * 10 + Math.min(20, depth) * 0.25 - gap * 0.3;
    if (!best || score > best.score) best = { foe, score };
  }
  return best;
}

/** Comes from behind when there is time for it. Returns the place to walk to. */
export function approach(world: World, bot: Bot, foe: Unit): { x: number; y: number } {
  const gap = bot.distanceTo(foe);
  if (bot.skill.macro < 2 || gap < 11) return foe;
  const theirs = world.map.match!.hearths[bot.team.senses.team === 0 ? 1 : 0];
  const away = hypot(theirs.x - foe.x, theirs.y - foe.y) || 1;
  const x = foe.x + ((theirs.x - foe.x) / away) * 6;
  const y = foe.y + ((theirs.y - foe.y) / away) * 6;
  const covered = world.match!.structures.some(
    (tower) =>
      tower.alive &&
      tower.team !== bot.unit.team &&
      tower.def.attack &&
      hypot(tower.x - x, tower.y - y) < TOWER_REACH + 2,
  );
  return covered || !world.grid.walkable(x, y, 1) ? foe : { x, y };
}

/** Seconds a hunter waits at an empty camp. */
const EARLY = 5;

/** Works on the monsters around, or walks to the chosen camp. */
export function camp(world: World, bot: Bot, index: number): void {
  const { unit, team } = bot;
  const near = team.senses.enemies.filter(({ def, x, y }) => def.kind === 'monster' && bot.isNear(x, y, 9));
  const awake = near.filter(({ memory, team: side }) => side === 2 && memory.awake);
  const small = near.filter(({ def }) => (def.worth?.xp ?? 0) < 150);
  if (awake.length > 0 || (small.length > 0 && bot.health > 0.35)) {
    bot.doing = 'camp';
    const list = awake.length > 0 ? awake : small;
    hunt(
      world,
      bot,
      list.reduce((a, b) => (weight(b, unit) < weight(a, unit) ? b : a)),
    );
    return;
  }
  const spot = world.match!.camps[index]?.spot;
  if (!spot) {
    wait(world, bot);
    return;
  }
  // Too early: better a threat to a lane than a guest in an empty clearing.
  const early = team.senses.campAt[index] - world.time;
  if (early > EARLY && bot.skill.macro >= 1 && bot.isNear(spot.x, spot.y, 14) && lurk(world, bot)) return;
  bot.doing = 'walk to camp';
  bot.linger(world, spot.x + Math.cos(spot.facing) * 3, spot.y + Math.sin(spot.facing) * 3, 0.5);
}

export function wait(world: World, bot: Bot): void {
  if (bot.hero.role === 'wild' && bot.skill.macro >= 1 && lurk(world, bot)) return;
  bot.doing = 'wait';
  const own = world.map.match!.hearths[bot.team.senses.team];
  bot.linger(world, own.x * 0.45, bot.unit.y > 0 ? 24 : -24, 3);
}

/** Beside the closest lane, a little behind the own wave: close enough to join in at once. */
function lurk(world: World, bot: Bot): boolean {
  const { team, unit } = bot;
  let best = { x: 0, y: 0, gap: 60 };
  team.lanes.forEach((line, lane) => {
    const { own, enemy, home } = frontOf(world, team, lane);
    const meets = Number.isFinite(enemy) ? enemy : Math.max(own, line.length / 2);
    const { x, y } = line.point(Math.max(home + 4, Math.min(meets, line.length * 0.6) - 9));
    // The outer lanes are left towards the middle of the map, the middle one towards the side the bot comes from.
    const aside = Math.sign(Math.abs(y) > 30 ? -y : unit.y) || 1;
    const off = LURKING.find((far) => world.grid.walkable(x, y + aside * far, 2.5)) ?? 0;
    const gap = bot.distanceTo({ x, y: y + aside * off });
    if (gap < best.gap) best = { x, y: y + aside * off, gap };
  });
  if (best.gap === 60 || team.influence.risk(best.x, best.y, unit) > 0.5) return false;
  bot.doing = 'lurk';
  bot.linger(world, best.x, best.y, 3);
  return true;
}

/** The one with the least health first, but not across the clearing. */
function weight(prey: Unit, unit: Unit): number {
  return (
    prey.health * 0.2 + hypot(prey.x - unit.x, prey.y - unit.y) * 30 - (prey.id === unit.target ? 60 : 0)
  );
}

/** A giant, together with the others. */
export function joinHunt(world: World, bot: Bot, id: number, x: number, y: number): void {
  bot.doing = 'giant';
  const { team } = bot;
  const target = world.unit(id);
  if (!target?.alive) return;
  if (bot.distanceTo(target) > 13) {
    bot.walk(world, target.x || x, target.y || y, 3);
    return;
  }
  if (snuff(world, bot, target.x, target.y)) return;
  // Announced to everybody, but there may be a wall in between: nobody strikes what they cannot see.
  if (!target.seen[team.senses.team]) {
    bot.walk(world, target.x, target.y, 1);
    return;
  }
  // Wait for the others, unless it is already going on.
  const here = team.senses.alliesNear(target.x, target.y, 15).length;
  if (here < Math.min(2, team.party.size) && !target.memory.awake) {
    const gap = bot.distanceTo(target) || 1;
    const { x: ownX, y: ownY } = bot.unit;
    bot.linger(world, target.x + ((ownX - target.x) / gap) * 11, target.y + ((ownY - target.y) / gap) * 11);
    return;
  }
  // Whoever carries the Brand holds it back until it finishes the giant off, see `hunt`.
  hunt(world, bot, target);
}
