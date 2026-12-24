/** Eight times per second: is there a fight, is it time to leave, and what is there to do? */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { canShop } from '../sim/systems/shop.ts';
import type { Bot } from './bot.ts';
import { GROUP_FROM } from './captain.ts';
import { canFinish, engage, type Fight, judge, retreat, use } from './fight.ts';
import { planJob } from './jobs.ts';
import { lane, wantsPush } from './lane.ts';
import { goShopping } from './shopping.ts';
import { canStandAt, isEscorted, lastBlow, openPrize, towerOver } from './siege.ts';
import { breakWards, putWard } from './wards.ts';
import { approach, camp, joinHunt, wait } from './wild.ts';

/** Below this chance a duel in the lane is lost. */
const LOST = 0.4;
/** Whoever is further away from what has to be defended goes there first. The lane keeps them closer than this. */
const AWAY = 16;

export function think(world: World, bot: Bot): void {
  const { unit, team, hero } = bot;
  // Fingers first: whoever is stepping out of a shot does not think about gold.
  if (world.time < bot.dodgingUntil && unit.alive) return;
  bot.foeUntil = 0;
  bot.strike = null;
  bot.learn(world);
  bot.feel(world);
  if (canShop(world, unit)) {
    goShopping(world, bot);
    bot.purse = hero.gold;
  }
  if (!unit.alive) {
    bot.doing = 'fallen';
    bot.retreating = false;
    bot.fight = null;
    return;
  }
  const home = world.map.match!.hearths[team.senses.team];
  const fromHome = bot.distanceTo(home);
  const fight = judge(world, bot, unit.x, unit.y);
  bot.fight = fight;
  // On the way home, and nobody is coming: stand still. Otherwise it is better to walk.
  if (unit.cast?.ability.def.channel && fight.foes.length === 0) return;
  if (fromHome < world.match!.rules.hearth.radius && (bot.health < 0.92 || bot.mana < 0.85)) {
    bot.doing = 'rest';
    bot.retreating = false;
    return;
  }
  if (bot.boasts(world, fight.foes.length)) return;
  if (world.time < 20) {
    toPost(world, bot);
    return;
  }
  if (world.time >= bot.planAt) planJob(world, bot, fight);
  const well = lastBlow(world, bot);
  if (well) {
    bot.doing = 'last blow';
    bot.retreating = false;
    bot.attack(world, well);
    return;
  }
  if (wantsOut(world, bot, fight)) {
    leave(world, bot, fight, fromHome);
    return;
  }
  if (bot.health < 0.62) snack(world, bot);
  if (takesFight(world, bot, fight)) return;
  if (world.time < bot.waryUntil && mayWait(bot)) {
    bot.doing = 'wait';
    bot.linger(world, unit.x, unit.y);
    return;
  }
  if (fight.foes.length === 0 && !team.isEnding() && breakWards(world, bot)) return;
  work(world, bot, fight, fromHome);
}

/** Before the first wave everybody walks to their place. */
function toPost(world: World, bot: Bot): void {
  bot.doing = 'to post';
  if (bot.hero.items.every((item) => item === null)) return;
  if (bot.lane < 0) {
    planJob(world, bot, bot.fight!);
    camp(world, bot, bot.job.kind === 'camp' ? bot.job.target : -1);
    return;
  }
  const line = bot.team.lanes[bot.lane];
  const { x, y } = line.point(line.length * 0.36);
  bot.linger(world, x, y, 2);
}

/** Low on health, or warned by the player. Decides with a gap between leaving and coming back. */
function wantsOut(world: World, bot: Bot, fight: Fight): boolean {
  const { team, temper, skill, unit } = bot;
  const defending = team.party.has(bot) && team.objective.kind === 'defend';
  // Beginners notice too late.
  const base = defending ? 0.18 : skill.macro === 0 ? 0.22 : 0.29;
  // Those who think ahead stay for the end of a fight that is as good as won, as long as nobody is after them.
  const safe = skill.combos === 2 && fight.foes.length > 0 && fight.chances > 0.68;
  const hunted = safe && fight.foes.some((foe) => bot.distanceTo(foe) < foe.stats.range + 2);
  const stay = (bot.isCareless(world) ? 0.08 : 0) + (safe && !hunted ? 0.1 : 0);
  // The best players know when a duel is lost, and leave the lane while they still can.
  const alone = !defending && world.time < GROUP_FROM && fight.foes.length > 0;
  const lost = skill.macro === 3 && alone && fight.chances < LOST ? 0.16 : 0;
  const limit = Math.max(0.12, base + temper.care + lost - stay);
  const ending = skill.macro >= 2 && team.isEnding() && fight.foes.length === 0 && isOnTheWay(world, bot);
  if (ending) bot.retreating = false;
  else if (bot.health < limit) bot.retreating = true;
  else if (bot.health > 0.72) bot.retreating = false;
  const warned = team.requests.some(
    ({ kind, x, y }) => kind === 'danger' && hypot(x - unit.x, y - unit.y) < 16,
  );
  return bot.retreating || (warned && fight.foes.length > 0 && fight.chances < 0.7);
}

/** Belongs to those who end it, or stands so close that it would be a shame to leave. */
function isOnTheWay(world: World, bot: Bot): boolean {
  const { team } = bot;
  return team.party.has(bot) || bot.distanceTo(world.map.match!.hearths[team.senses.team === 0 ? 1 : 0]) < 45;
}

function leave(world: World, bot: Bot, fight: Fight, fromHome: number): void {
  const { unit, skill } = bot;
  const { foes, chances } = fight;
  if (foes.length > 0 && bot.health > 0.12 && skill.combos > 0) {
    // One more blow, and the other one is down: nobody runs from that.
    const own = bot.team.fighter(world, unit);
    const last = foes.find(
      (foe) => canFinish(bot, foe, own, 1) && (!towerOver(world, bot, foe.x, foe.y) || chances > 0.6),
    );
    if (last && engage(world, bot, { ...fight, foes: [last] })) return;
    if (chances > 0.68 && engage(world, bot, fight)) return;
  }
  if (foes.length === 0 && world.time - unit.lastDamagedAt > 2.5 && goHome(world, bot, fromHome)) return;
  retreat(world, bot, fight);
}

/** Decides about champions in view. Returns true when the bot fights or steps back. */
function takesFight(world: World, bot: Bot, fight: Fight): boolean {
  const { unit, team, skill, job, profile } = bot;
  if (fight.foes.length === 0) {
    bot.committedUntil = 0;
    return false;
  }
  const together = team.party.has(bot) || job.kind === 'gank' || job.kind === 'assist' || job.kind === 'help';
  const laning = (job.kind === 'lane' || job.kind === 'side') && world.time < GROUP_FROM + 120;
  const committed = world.time < bot.committedUntil;
  const own = team.fighter(world, unit);
  const inside = towerOver(world, bot, unit.x, unit.y);
  const prize = fight.chances > 0.7 ? openPrize(world, bot) : undefined;
  const theirs = world.map.match!.hearths[team.senses.team === 0 ? 1 : 0];
  const shelter = world.match!.rules.hearth.radius + 1;
  const goals: Unit[] = [];
  let finish = false;
  for (const foe of fight.foes) {
    const down = canFinish(bot, foe, own, skill.combos === 0 ? 1 : 2);
    const tower = towerOver(world, bot, foe.x, foe.y, unit.stats.range > 3 ? -unit.stats.range : 0.4);
    if (tower && !mayDive(world, bot, fight, tower, down)) continue;
    // Far into enemy land only for a sure thing.
    if (skill.macro >= 2 && !down && !together && team.influence.danger(foe.x, foe.y) > 0.72) continue;
    const reach = Math.max(unit.stats.range + 1.8, together || fight.chances > 0.6 ? profile.reach : 0);
    const chase = down || committed || (together && fight.chances > 0.55) ? 4 : 0;
    if (bot.distanceTo(foe) > (prize && !down ? unit.stats.range + 2 : reach + chase)) continue;
    // At their Hearth they heal faster than anybody can strike.
    if (skill.macro > 0 && hypot(foe.x - theirs.x, foe.y - theirs.y) < shelter) continue;
    goals.push(foe);
    finish ||= down;
  }
  let needed = skill.nerve + (laning ? 0.11 : 0);
  if (together) needed -= 0.05;
  if (committed) needed -= 0.1;
  if (finish) needed -= 0.14;
  // Good teams start together and leave together.
  const called = skill.macro >= 2 ? team.heard(world, unit.x, unit.y) : 0;
  needed -= called * (called > 0 ? 0.14 : 0.08);
  const edge = fight.chances + bot.mood;
  const crowd = skill.macro >= 2 && fight.friends.length > 1;
  if (goals.length > 0 && edge >= needed && !(inside && !finish && !canStandAt(world, bot, inside))) {
    // The hunter of the other side may be around the corner.
    if (engage(world, bot, { ...fight, foes: goals })) {
      bot.committedUntil = world.time + 1.5;
      if (crowd && fight.foes.length > 1) team.shout(world, true, unit);
      return true;
    }
  }
  const pressed = fight.foes.some((foe) => bot.distanceTo(foe) < foe.stats.range + (committed ? 3 : 5));
  if (pressed && edge < (called < 0 ? 0.44 : 0.34)) {
    if (crowd && edge < 0.34) team.shout(world, false, unit);
    if (skill.macro > 0) bot.waryUntil = world.time + bot.rng.range(2, 4);
    retreat(world, bot, fight);
    return true;
  }
  return false;
}

/** In a lane there are minions to look after, at home there is something to defend. Everybody else can wait for a moment. */
function mayWait({ job, team }: Bot): boolean {
  if (job.kind === 'lane' || job.kind === 'home') return false;
  return job.kind !== 'objective' || (team.objective.kind !== 'defend' && !team.finishing);
}

/** Below an enemy tower only for those who can afford it. */
function mayDive(world: World, bot: Bot, { chances }: Fight, tower: Unit, down: boolean): boolean {
  const { skill } = bot;
  if (canStandAt(world, bot, tower)) return true;
  if (skill.dive > 1 || !down) return !down ? chances > skill.dive + 0.08 : false;
  return chances > skill.dive - 0.12 && bot.health > 0.45;
}

/** Does what the plan says. */
function work(world: World, bot: Bot, fight: Fight, fromHome: number): void {
  const { job, team, unit } = bot;
  switch (job.kind) {
    case 'home':
      if (goHome(world, bot, fromHome)) return;
      if (bot.lane >= 0 && fight.foes.length === 0 && !team.party.has(bot)) break;
      retreat(world, bot, fight);
      return;
    case 'objective':
      follow(world, bot, fight);
      return;
    case 'side':
      lane(world, bot, job.lane, true, fight);
      return;
    case 'camp':
      camp(world, bot, job.target);
      return;
    case 'ward':
      putWard(world, bot, job);
      return;
    case 'gank':
    case 'assist':
    case 'help': {
      bot.doing = job.kind;
      const foe = world.unit(job.target);
      const spot = foe && team.senses.sees(foe) ? approach(world, bot, foe) : job;
      // Not into the reach of a tower for somebody who is not worth it.
      const tower = towerOver(world, bot, spot.x, spot.y);
      if (tower && bot.distanceTo(tower) < 14 && !isEscorted(world, bot, tower)) {
        if (fight.chances < bot.skill.dive) {
          bot.planAt = 0;
          bot.walk(world, unit.x, unit.y);
          return;
        }
      }
      bot.walk(world, spot.x, spot.y, 1);
      return;
    }
    case 'lane':
      lane(world, bot, job.lane, wantsPush(world, bot, job.lane), fight);
      return;
    case 'wait':
      wait(world, bot);
      return;
  }
  lane(world, bot, bot.lane, wantsPush(world, bot, bot.lane), fight);
}

/** The goal of the whole team. */
function follow(world: World, bot: Bot, fight: Fight): void {
  const { team } = bot;
  const { objective } = team;
  switch (objective.kind) {
    case 'giant':
      joinHunt(world, bot, objective.unit, objective.x, objective.y);
      return;
    case 'gather':
      bot.doing = 'gather';
      if (fight.foes.length === 0 && bot.profile.prepare?.(bot.tools(world), objective.x, objective.y))
        return;
      spread(world, bot, objective.x, objective.y);
      return;
    case 'defend':
      bot.doing = 'defend';
      if (bot.skill.macro > 0 && isFasterHome(world, bot, objective) && goHome(world, bot, 99)) return;
      if (bot.distanceTo(objective) > AWAY) bot.walk(world, objective.x, objective.y, 3);
      else if (objective.lane >= 0) lane(world, bot, objective.lane, true, fight);
      else holdGround(world, bot, objective.x, objective.y);
      return;
    case 'push':
      lane(world, bot, objective.lane, true, fight);
      return;
    default:
      if (bot.lane >= 0) lane(world, bot, bot.lane, wantsPush(world, bot, bot.lane), fight);
      else wait(world, bot);
  }
}

/** Whether the way over the own Hearth is shorter than the way on foot. */
function isFasterHome(world: World, { unit, team }: Bot, { x, y }: { x: number; y: number }): boolean {
  const home = world.map.match!.hearths[team.senses.team];
  const recall = unit.abilities.find(({ slot }) => slot === 'B');
  // Ways are longer than the straight line.
  const walk = (hypot(x - unit.x, y - unit.y) * 1.25) / unit.stats.moveSpeed;
  const back = (hypot(x - home.x, y - home.y) * 1.25) / unit.stats.moveSpeed;
  return recall !== undefined && walk > recall.def.windup + back + 1;
}

/** Stands with the others, but not on top of them. */
function spread(world: World, bot: Bot, x: number, y: number): void {
  const index = bot.team.bots.indexOf(bot);
  const angle = (index / 5) * Math.PI * 2;
  bot.linger(world, x + Math.cos(angle) * 3, y + Math.sin(angle) * 3);
}

/** Goes back to a quiet place and recalls. Returns false when it is not possible right now. */
function goHome(world: World, bot: Bot, fromHome: number): boolean {
  const { unit, team } = bot;
  bot.doing = 'go home';
  if (fromHome < 30) {
    const home = world.map.match!.hearths[team.senses.team];
    bot.walk(world, home.x, home.y, 2);
    return true;
  }
  if (team.senses.rumoured(world, unit.x, unit.y, 14, 4) > 0 || world.time - unit.lastDamagedAt < 1.5)
    return false;
  if (team.senses.enemies.some(({ x, y, def }) => def.kind !== 'ward' && bot.isNear(x, y, 9))) return false;
  if (!unit.cast) bot.cast(world, 'B', unit.x, unit.y);
  return true;
}

function snack(world: World, bot: Bot): void {
  const { unit } = bot;
  if (!use(world, bot, 'item.glowroot', unit.x, unit.y))
    use(world, bot, 'item.pilgrims_kettle', unit.x, unit.y);
}

function holdGround(world: World, bot: Bot, x: number, y: number): void {
  const foe = bot.team.senses.enemies.find((other) => isIntruder(other, x, y));
  if (foe) bot.attack(world, foe);
  else spread(world, bot, x, y);
}

function isIntruder({ def, x, y, guarded }: Unit, px: number, py: number): boolean {
  return !guarded && (def.kind === 'minion' || def.kind === 'monster') && hypot(x - px, y - py) < 14;
}
