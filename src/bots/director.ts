import { Rng } from '../sim/core/rng.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { canShop } from '../sim/systems/shop.ts';
import { Bot } from './bot.ts';
import { engage, judge, retreat, towerOver, use } from './fight.ts';
import { lane } from './lane.ts';
import { goldGoal, goShopping } from './shopping.ts';
import { type Skill, STEADY } from './skill.ts';
import { Team } from './team.ts';
import { hunt, roam } from './wild.ts';

/** Ticks between two decisions of a bot, and between two plans of a team. */
const THINK = 8;
const PLAN = 60;
const LOOK = 6;
/** Gold that has to come in before a bot looks into the shop again. */
const FRESH_GOLD = 500;

/** Plays all champions that no human plays. */
export class Director {
  readonly teams: readonly [Team, Team];
  readonly bots: Bot[] = [];
  private readonly rng: Rng;

  constructor(world: World, seed: number, skill: Skill = STEADY, humans: readonly number[] = []) {
    this.rng = new Rng(seed * 7 + 3);
    this.teams = [new Team(world, 0), new Team(world, 1)];
    for (const unit of world.heroes) {
      if (unit.team === 2 || humans.includes(unit.id)) continue;
      const bot = new Bot(unit, this.teams[unit.team], skill, this.rng);
      this.bots.push(bot);
      this.teams[unit.team].bots.push(bot);
    }
  }

  /** Runs before every step of the world. */
  update(world: World): void {
    if (!world.match || world.match.winner >= 0) return;
    for (const team of this.teams) {
      if ((world.tick + team.senses.team * 3) % LOOK === 0) team.senses.look(world);
      if ((world.tick + team.senses.team * 30) % PLAN === 0) {
        team.plan(world);
        this.pickSigil(world, team);
      }
    }
    this.bots.forEach((bot, i) => {
      if ((world.tick + i) % THINK === 0) think(world, bot);
    });
  }

  private pickSigil(world: World, team: Team): void {
    const choice = world.match!.teams[team.senses.team].choice;
    // A human on the team decides, the clock helps if they do not.
    if (!choice || team.bots.length < 5) return;
    team.bots[0].order(world, { type: 'choose', sigil: choice.options[this.rng.int(choice.options.length)] });
  }
}

function think(world: World, bot: Bot): void {
  const { unit, team } = bot;
  bot.learn(world);
  bot.feel(world);
  if (canShop(world, unit)) {
    goShopping(world, unit, bot.profile.build(bot.hero.role));
    bot.purse = bot.hero.gold;
  }
  if (!unit.alive) {
    bot.doing = 'fallen';
    bot.retreating = false;
    return;
  }
  const home = world.map.match!.hearths[team.senses.team];
  const fromHome = Math.hypot(unit.x - home.x, unit.y - home.y);
  const fight = judge(world, bot, unit.x, unit.y);
  if (unit.cast?.ability.def.channel) {
    if (fight.foes.length === 0) return;
    // Somebody is coming: better walk.
  }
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
  const { party, objective } = team;
  const together = party.has(bot);
  const limit = together && objective.kind === 'defend' ? 0.18 : 0.3;
  if (bot.health < limit) bot.retreating = true;
  else if (bot.health > 0.75) bot.retreating = false;

  const { nerve } = bot.skill;
  if (bot.retreating) {
    if (fight.foes.length > 0 && fight.chances > 0.68 && bot.health > 0.15 && engage(world, bot, fight))
      return;
    if (fight.foes.length === 0 && world.time - unit.lastDamagedAt > 2.5 && goHome(world, bot, fromHome))
      return;
    retreat(world, bot, fight);
    return;
  }
  if (bot.health < 0.6 && fight.foes.length === 0) snack(world, bot);

  if (fight.foes.length > 0) {
    const weak = fight.foes.some((foe) => foe.health < foe.stats.health * 0.35);
    // Chasing across the lane is for fights that are as good as won.
    const reach = unit.stats.range + (weak || together || fight.chances > 0.62 ? 5 : 1.8);
    const close = fight.foes.some(({ x, y }) => Math.hypot(x - unit.x, y - unit.y) < reach);
    const dive = towerOver(world, bot, unit.x, unit.y) && !weak;
    const needed = nerve - bot.mood - (together ? 0.04 : 0) - (weak ? 0.06 : 0);
    if (close && !dive && fight.chances >= needed && engage(world, bot, fight)) return;
    if (close && fight.chances < 0.34) {
      retreat(world, bot, fight);
      return;
    }
  }
  if (wantsShop(world, bot, fight.foes.length) && goHome(world, bot, fromHome)) return;

  if (together && objective.kind === 'giant') {
    joinHunt(world, bot, objective.unit, objective.x, objective.y);
  } else if (together && objective.kind === 'defend') {
    bot.doing = 'defend';
    if (Math.hypot(unit.x - objective.x, unit.y - objective.y) > 12)
      bot.walk(world, objective.x, objective.y, 3);
    else if (objective.lane >= 0) lane(world, bot, objective.lane, true);
    else holdGround(world, bot, objective.x, objective.y);
  } else if (together && objective.kind === 'push') lane(world, bot, objective.lane, true);
  else if (team.sideBot === bot && team.sideLane >= 0) lane(world, bot, team.sideLane, true);
  else if (bot.lane >= 0) lane(world, bot, bot.lane, world.time > 720);
  else roam(world, bot);
}

/** Before the first wave everybody walks to their place. */
function toPost(world: World, bot: Bot): void {
  bot.doing = 'to post';
  if (bot.hero.items.every((item) => item === null)) return;
  if (bot.lane < 0) {
    roam(world, bot);
    return;
  }
  const line = bot.team.lanes[bot.lane];
  const { x, y } = line.point(line.length * 0.36);
  bot.walk(world, x, y, 3);
}

function wantsShop(world: World, bot: Bot, foes: number): boolean {
  if (foes > 0) return false;
  const { gold } = bot.hero;
  if (gold < bot.purse + FRESH_GOLD) return false;
  const goal = goldGoal(world, bot.unit, bot.profile.build(bot.hero.role));
  if (bot.team.party.has(bot)) {
    // With the others only for something big, and never away from a building or giant under attack.
    const busy = bot.team.objective.kind !== 'push' || bot.doing === 'siege';
    return !busy && goal < Infinity && gold >= Math.min(goal, 2200) && gold > 900;
  }
  return goal < Infinity && gold >= Math.min(goal, 1400) && gold > 700;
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
  const busy = team.senses.enemies.some(({ x, y }) => Math.hypot(x - unit.x, y - unit.y) < 9);
  if (busy) return false;
  if (!unit.cast) bot.cast(world, 'B', unit.x, unit.y);
  return true;
}

function snack(world: World, bot: Bot): void {
  const { unit } = bot;
  if (!use(world, bot, 'item.glowroot', unit.x, unit.y))
    use(world, bot, 'item.pilgrims_kettle', unit.x, unit.y);
}

function joinHunt(world: World, bot: Bot, id: number, x: number, y: number): void {
  bot.doing = 'giant';
  const { unit, team } = bot;
  const target = world.unit(id);
  if (!target?.alive) return;
  const near = Math.hypot(target.x - unit.x, target.y - unit.y);
  if (near > 13) {
    bot.walk(world, target.x || x, target.y || y, 3);
    return;
  }
  // Wait for the others, unless it is already going on.
  const here = team.senses.alliesNear(target.x, target.y, 15).length;
  if (here < Math.min(2, team.party.size) && !target.memory.awake) return;
  hunt(world, bot, target);
}

function holdGround(world: World, bot: Bot, x: number, y: number): void {
  const foe = bot.team.senses.enemies.find((other) => isIntruder(other, x, y));
  if (foe) bot.attack(world, foe);
  else bot.walk(world, x, y, 5);
}

function isIntruder({ def, x, y, guarded }: Unit, px: number, py: number): boolean {
  return !guarded && (def.kind === 'minion' || def.kind === 'monster') && Math.hypot(x - px, y - py) < 14;
}
