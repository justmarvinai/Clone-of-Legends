import { Rng } from '../sim/core/rng.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { Bot } from './bot.ts';
import { command } from './captain.ts';
import { moveHands } from './hands.ts';
import { hearPings } from './pings.ts';
import { type Level, SKILLS, type Skill } from './skill.ts';
import { Team } from './team.ts';
import { think } from './think.ts';

/** Ticks between two decisions of a bot, two looks around, and two plans of a team. */
const THINK = 8;
const LOOK = 6;
const PLAN = 60;
const MAP = 30;

export interface DirectorOptions {
  /** How well each side plays. */
  levels?: readonly [Level, Level];
  /** Changes single skills of a side, to find out what they are worth. Only for measuring. */
  tweaks?: readonly [Partial<Skill>, Partial<Skill>];
  /** Units that somebody else plays. */
  humans?: readonly number[];
}

/** Plays all champions that no human plays. */
export class Director {
  readonly teams: readonly [Team, Team];
  readonly bots: Bot[] = [];
  private readonly rng: Rng;

  constructor(
    world: World,
    seed: number,
    { levels = ['adept', 'adept'], tweaks = [{}, {}], humans = [] }: DirectorOptions = {},
  ) {
    // Neighbouring seeds give similar numbers at first, so the seed is stirred before it is used.
    this.rng = new Rng(Math.imul(seed + 0x9e37, 0x85ebca6b) >>> 0);
    this.teams = [new Team(world, 0), new Team(world, 1)];
    for (const unit of world.heroes) {
      if (unit.team === 2) continue;
      const team = this.teams[unit.team];
      if (humans.includes(unit.id)) {
        team.humans.push(unit);
        continue;
      }
      const bot = new Bot(unit, team, { ...SKILLS[levels[unit.team]], ...tweaks[unit.team] }, this.rng);
      this.bots.push(bot);
      team.bots.push(bot);
    }
  }

  /** Runs before every step of the world. */
  update(world: World): void {
    if (!world.match || world.match.winner >= 0) return;
    for (const team of this.teams) {
      const { team: side } = team.senses;
      if ((world.tick + side * 3) % LOOK === 0) team.look(world);
      if ((world.tick + side * 15) % MAP === 0) team.influence.update(world, team.senses);
      if ((world.tick + side * 30) % PLAN === 0) {
        command(world, team);
        this.pickSigil(world, team);
      }
      team.threats.update(world);
    }
    this.bots.forEach((bot, i) => {
      if ((world.tick + i) % THINK === 0) think(world, bot);
      else moveHands(world, bot);
    });
  }

  /** Runs after every step, before the events are cleared: what the teams saw and heard. */
  listen(world: World): void {
    if (world.events.length === 0) return;
    for (const team of this.teams) {
      team.senses.hear(world);
      team.threats.hear(world);
      hearPings(world, team);
    }
  }

  botOf(unit: Unit): Bot | undefined {
    return this.bots.find((bot) => bot.unit === unit);
  }

  private pickSigil(world: World, team: Team): void {
    const choice = world.match!.teams[team.senses.team].choice;
    // A human on the team decides, the clock helps if they do not.
    if (!choice || team.humans.length > 0) return;
    team.bots[0].order(world, { type: 'choose', sigil: choice.options[this.rng.int(choice.options.length)] });
  }
}
