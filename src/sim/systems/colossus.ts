import { addEffect, findEffect, setStacks } from '../core/effects.ts';
import type { Match } from '../core/match.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { placeMonster } from './camps.ts';
import { creditFor, giveExperience, giveGold } from './economy.ts';

/** The walking giant of the Seam, and the Sigils it carries. */
export function updateColossus(world: World, match: Match): void {
  const { colossus, rules } = match;
  if (!colossus.unit && world.time >= colossus.nextAt) {
    const { patrol } = world.map.match!;
    const north = world.rng.int(2) === 0;
    const x = north ? patrol[0] : patrol.at(-2)!;
    const y = north ? patrol[1] : patrol.at(-1)!;
    const level = 1 + Math.floor((world.time - rules.colossus.first) / rules.colossus.levelEvery);
    colossus.unit = placeMonster(world, rules.colossus.unit, x, y, north ? -Math.PI / 2 : Math.PI / 2, level);
    colossus.unit.memory.heading = north ? 1 : -1;
    colossus.unit.memory.restUntil = world.time + rules.colossus.rest;
    world.emit({ type: 'news', news: 'colossusUp', team: 2, x, y });
  }
  for (const team of [0, 1] as const) {
    const { choice } = match.teams[team];
    if (choice && world.time >= choice.until) chooseSigil(world, team, choice.options[0]);
  }
}

export function colossusFell(world: World, match: Match, unit: Unit, killer: Unit): void {
  const { rules } = match;
  match.colossus.unit = null;
  match.colossus.nextAt = world.time + rules.colossus.every;
  const hero = creditFor(world, rules, unit, killer);
  const team = hero?.team ?? killer.team;
  if (team === 2) return;
  const state = match.teams[team];
  for (const other of world.heroes) {
    if (other.team !== team) continue;
    giveGold(world, other, rules.colossus.gold, unit);
    giveExperience(world, rules, other, rules.colossus.xp);
  }
  world.emit({ type: 'news', news: 'colossusDown', team, x: unit.x, y: unit.y });
  // An open choice is settled before the next one begins.
  if (state.choice) chooseSigil(world, team, state.choice.options[0]);
  if (state.sigils.length >= rules.colossus.maxSigils) return;
  const pool = rules.colossus.sigils.filter((id) => state.sigils.filter((won) => won === id).length < 2);
  const first = pool.splice(world.rng.int(pool.length), 1)[0];
  const second = pool[world.rng.int(pool.length)];
  state.choice = { options: [first, second], until: world.time + rules.colossus.choiceTime };
}

export function chooseSigil(world: World, team: 0 | 1, sigil: string): void {
  const state = world.match?.teams[team];
  if (!state?.choice?.options.includes(sigil)) return;
  state.choice = null;
  state.sigils.push(sigil);
  for (const unit of world.heroes) if (unit.team === team) wearSigil(world, unit, sigil, state.sigils);
  world.emit({ type: 'news', news: 'sigil', team, x: 0, y: 0, detail: sigil });
}

function wearSigil(world: World, unit: Unit, sigil: string, won: readonly string[]): void {
  const key = `sigil.${sigil}`;
  const effect = findEffect(unit, key) ?? addEffect(world, unit, world.effect(key));
  setStacks(unit, effect, won.filter((id) => id === sigil).length);
}
