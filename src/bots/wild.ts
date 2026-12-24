/** The hunter: clears camps one after the other and looks for a chance in the lanes. */
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { engage, judge, use } from './fight.ts';

const MOVE_SPEED = 5.5;

/** Hits a monster with everything the champion has for it. */
export function hunt(world: World, bot: Bot, prey: Unit): void {
  const { unit, profile } = bot;
  const brand = 450 + 40 * (unit.level - 1);
  const big = (prey.def.worth?.gold ?? 0) > 60;
  if (
    big &&
    prey.health < brand &&
    prey.health > brand * 0.35 &&
    use(world, bot, 'talisman.brand', prey.x, prey.y, prey)
  ) {
    return;
  }
  const gap = Math.hypot(prey.x - unit.x, prey.y - unit.y);
  if (gap < 9 && profile.clear(bot.moment(world, prey, [unit], [], 1))) return;
  bot.attack(world, prey);
}

/** The camp that is worth the walk most: soon there, soon full. */
function nextCamp(world: World, bot: Bot): number {
  const { unit, team } = bot;
  let best = -1;
  let bestTime = 60;
  world.match!.camps.forEach(({ spot }, i) => {
    if (spot.side !== team.senses.team) return;
    const walk = (Math.hypot(spot.x - unit.x, spot.y - unit.y) * 1.25) / MOVE_SPEED;
    const wait = Math.max(0, team.senses.campAt[i] - world.time - walk);
    // Buffs first when both are there.
    const cost = walk + wait * 1.5 - (world.match!.rules.camps[spot.camp].buff ? 5 : 0);
    if (cost < bestTime) {
      bestTime = cost;
      best = i;
    }
  });
  return best;
}

/** A lane in which an enemy stands far from home while a friend is close. */
function findGank(world: World, bot: Bot): Unit | null {
  const { unit, team } = bot;
  if (unit.level < 3 || bot.health < 0.6 || bot.mana < 0.35) return null;
  let best: Unit | null = null;
  let bestGap = 42;
  for (const foe of team.senses.enemyChampions) {
    const gap = Math.hypot(foe.x - unit.x, foe.y - unit.y);
    if (gap >= bestGap) continue;
    const own = world.map.match!.hearths[team.senses.team];
    const theirs = world.map.match!.hearths[team.senses.team === 0 ? 1 : 0];
    // Only beyond the middle of the map on our side, where the way home is long.
    if (Math.hypot(foe.x - own.x, foe.y - own.y) > Math.hypot(foe.x - theirs.x, foe.y - theirs.y) + 6)
      continue;
    const { friends, foes, chances } = judge(world, bot, foe.x, foe.y, 15);
    if (friends.length === 0 || foes.length === 0 || chances < 0.4) continue;
    best = foe;
    bestGap = gap;
  }
  return best;
}

export function roam(world: World, bot: Bot): void {
  const { unit, team } = bot;
  const near = team.senses.enemies.filter(
    ({ def, x, y }) => def.kind === 'monster' && Math.hypot(x - unit.x, y - unit.y) < 9,
  );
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
  const prey = findGank(world, bot);
  if (prey) {
    bot.doing = 'gank';
    const fight = judge(world, bot, unit.x, unit.y);
    if (fight.foes.length > 0 && engage(world, bot, fight)) return;
    bot.walk(world, prey.x, prey.y, 1);
    return;
  }
  const next = nextCamp(world, bot);
  if (next < 0) {
    bot.doing = 'wait';
    const own = world.map.match!.hearths[team.senses.team];
    bot.walk(world, own.x * 0.45, unit.y > 0 ? 24 : -24, 4);
    return;
  }
  bot.doing = 'walk to camp';
  const { spot } = world.match!.camps[next];
  bot.walk(world, spot.x + Math.cos(spot.facing) * 3, spot.y + Math.sin(spot.facing) * 3, 1);
}

/** The one with the least health first, but not across the clearing. */
function weight(prey: Unit, unit: Unit): number {
  return (
    prey.health * 0.2 + Math.hypot(prey.x - unit.x, prey.y - unit.y) * 30 - (prey.id === unit.target ? 60 : 0)
  );
}
