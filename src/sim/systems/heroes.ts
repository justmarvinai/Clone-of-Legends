import type { Command } from '../core/commands.ts';
import { DT, TICK_RATE } from '../core/constants.ts';
import { addEffect } from '../core/effects.ts';
import type { Hero } from '../core/hero.ts';
import { TIER } from '../core/mapdef.ts';
import { hypot } from '../core/math.ts';
import { abilityIn, setMod, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { chooseSigil } from './colossus.ts';
import { dealDamage } from './damage.ts';
import { isOwnLight } from './daylight.ts';
import { canLearn } from './levels.ts';
import { buy, sell, swap, undo } from './shop.ts';

/** Orders that only make sense for champions in a match. Returns true when it was one of them. */
export function applyHeroCommand(world: World, unit: Unit, hero: Hero, command: Command): boolean {
  switch (command.type) {
    case 'skill': {
      const ability = abilityIn(unit, command.slot);
      if (ability && canLearn(unit, ability)) {
        hero.points--;
        ability.rank++;
      }
      return true;
    }
    case 'buy':
      buy(world, unit, hero, command.item);
      return true;
    case 'sell':
      sell(world, unit, hero, command.index);
      return true;
    case 'swap':
      swap(world, unit, hero, command.from, command.to);
      return true;
    case 'undo':
      undo(world, unit, hero);
      return true;
    case 'ping': {
      const { ping, x, y, target = 0 } = command;
      world.emit({ type: 'ping', unit: unit.id, team: unit.team, ping, x, y, target });
      return true;
    }
    case 'choose':
      if (unit.team !== 2) chooseSigil(world, unit.team, command.sigil);
      return true;
    case 'surrender':
      world.surrender(unit);
      return true;
    default:
      return false;
  }
}

/** Healing at home, the bonus of the own light, new Lanterns. Runs for living and fallen champions. */
export function updateHeroes(world: World): void {
  const { match } = world.map;
  if (!match) return;
  const { rules } = match;
  for (const unit of world.heroes) {
    const hero = unit.hero!;
    refillLanterns(world, hero, rules.lantern);
    if (!unit.alive || unit.team === 2) continue;
    const home = match.hearths[unit.team];
    const away = match.hearths[unit.team === 0 ? 1 : 0];
    const { hearth } = rules;
    const gap = hypot(unit.x - home.x, unit.y - home.y);
    if (gap <= hearth.radius) {
      unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * hearth.healShare * DT);
      unit.mana = Math.min(unit.stats.mana, unit.mana + unit.stats.mana * hearth.manaShare * DT);
      const { effect, duration } = hearth.wind;
      if (world.tick % 6 === 0 && world.time - unit.lastFoughtAt >= rules.daylight.calm)
        addEffect(world, unit, world.effect(effect), { duration });
    }
    if (gap > hearth.shopRadius && hero.undo.length > 0) hero.undo.length = 0;
    if (hypot(unit.x - away.x, unit.y - away.y) <= hearth.radius) scorch(world, unit, hearth.enemyDamage);
    const { calm, speed, regenShare } = rules.daylight;
    const basking = world.time - unit.lastFoughtAt >= calm && isOwnLight(world, unit);
    const was = unit.mods.has('daylight');
    if (basking !== was) setMod(unit, 'daylight', basking ? { percent: { moveSpeed: speed } } : null);
    if (basking) unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * regenShare * DT);
  }
}

function refillLanterns(world: World, hero: Hero, rules: { charges: number; recharge: number }): void {
  const { lanterns } = hero;
  if (lanterns.charges >= rules.charges) return;
  if (lanterns.nextAt === 0) lanterns.nextAt = world.time + rules.recharge;
  if (world.time < lanterns.nextAt) return;
  lanterns.charges++;
  lanterns.nextAt = lanterns.charges < rules.charges ? world.time + rules.recharge : 0;
}

/** Nobody camps on the Hearth of the enemy. */
function scorch(world: World, unit: Unit, perSecond: number): void {
  const every = TICK_RATE / 4;
  if (world.tick % every !== 0) return;
  const well = world.match?.structures.find(
    ({ team, spawn }) => team !== unit.team && spawn.tier === TIER.daywell,
  );
  if (!well) return;
  dealDamage(world, {
    source: well,
    target: unit,
    amount: perSecond / 4,
    type: 'true',
    cause: 'effect',
    crit: false,
    area: false,
    visual: 'hearth.burn',
    dirX: 0,
    dirY: 0,
  });
}
