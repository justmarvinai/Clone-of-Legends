import type { ItemDef } from '../sim/core/items.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { itemById, plan, whyNotBuy } from '../sim/systems/shop.ts';
import type { Bot } from './bot.ts';
import { profileOf } from './profiles/index.ts';
import type { Kind } from './profiles/profile.ts';

/** Answers to an enemy who heals a lot. */
const AGAINST_HEALING: Record<Kind, string> = {
  tank: 'thistle_collar',
  fighter: 'gravediggers_spade',
  assassin: 'gravediggers_spade',
  marksman: 'rust_nail_arrow',
  mage: 'wormwood_vial',
  enchanter: 'wormwood_vial',
};
const MAGIC: readonly Kind[] = ['mage', 'enchanter'];

/** In the bag, or already built into something in the bag. */
function owned(world: World, unit: Unit, id: string): boolean {
  const contains = (def: ItemDef): boolean =>
    def.id === id ||
    (def.from ?? []).some((part) => {
      const piece = itemById(world, part);
      return piece !== undefined && contains(piece);
    });
  return unit.hero!.items.some((item) => item && contains(item.def));
}

/** The usual list, changed by what the enemies do. Everything here can be read from the scoreboard. */
export function listOf(world: World, bot: Bot): readonly string[] {
  const { skill, profile, team, unit } = bot;
  const usual = profile.build(bot.hero.role).items;
  if (skill.macro === 0) return usual;
  const list = [...usual];
  let magic = 0;
  let blades = 0;
  let healing = 0;
  let assassins = 0;
  for (const rival of team.senses.rivals) {
    const { kind } = profileOf(rival.def.id);
    // Whoever is ahead counts more.
    const weight = Math.max(0.5, 1 + (rival.hero!.kills - rival.hero!.deaths) * 0.12);
    if (MAGIC.includes(kind)) magic += weight;
    else if (kind !== 'tank') blades += weight;
    if (kind === 'enchanter') healing += 1.2;
    if (rival.hero!.items.some((item) => (item?.def.mod?.flat?.lifesteal ?? 0) > 0.08)) healing += 1;
    if (kind === 'assassin') assassins += weight;
  }
  const swap = (from: string, to: string) => {
    const at = list.indexOf(from);
    if (at >= 0 && !list.includes(to) && !owned(world, unit, from)) list[at] = to;
  };
  const forward = (id: string, place: number) => {
    const at = list.indexOf(id);
    if (at > place) list.splice(place, 0, ...list.splice(at, 1));
  };
  const { kind } = profile;
  if (kind === 'tank' || kind === 'fighter' || bot.hero.role === 'support') {
    if (magic > blades) swap('drillmaster_boots', 'pilgrim_boots');
    else swap('pilgrim_boots', 'drillmaster_boots');
  }
  if (kind === 'tank') forward(magic > blades ? 'quietus_mantle' : 'iron_choir', 3);
  const cure = AGAINST_HEALING[kind];
  if (healing >= 1.2) {
    if (list.includes(cure)) forward(cure, 4);
    else list.splice(4, 0, cure);
  }
  // Those with a short life protect themselves earlier against those who come for them.
  if (assassins > 1.2 && kind === 'mage') forward('folding_screen', 4);
  if (assassins + magic > 2.6 && kind === 'marksman') forward('last_lamp', 4);
  return list;
}

/** The next finished piece on the list. */
export function nextItem(world: World, bot: Bot): ItemDef | null {
  for (const id of listOf(world, bot)) {
    if (owned(world, bot.unit, id)) continue;
    const item = itemById(world, id);
    if (item) return item;
  }
  return null;
}

/** Gold still missing for the next piece, or for the next useful part of it. */
export function goldGoal(world: World, bot: Bot): number {
  const item = nextItem(world, bot);
  if (!item) return Infinity;
  return plan(bot.hero.items, item, (id) => itemById(world, id)).price;
}

/** Parts of an item that are not in the bag yet, the expensive ones first. */
function missingParts(world: World, unit: Unit, item: ItemDef): ItemDef[] {
  const bag = unit.hero!.items.map((piece) => piece?.def.id ?? '');
  const missing: ItemDef[] = [];
  const walk = (def: ItemDef) => {
    for (const id of def.from ?? []) {
      const index = bag.indexOf(id);
      if (index >= 0) {
        bag[index] = '';
        continue;
      }
      const part = itemById(world, id);
      if (!part) continue;
      missing.push(part);
      walk(part);
    }
  };
  walk(item);
  return missing.sort((a, b) => b.cost - a.cost);
}

/** Buys as much as the gold allows. */
export function goShopping(world: World, bot: Bot): void {
  const { unit, hero } = bot;
  if (world.time < 60 && hero.items.every((item) => item === null)) {
    for (const id of bot.profile.build(hero.role).start) world.issue(unit.id, { type: 'buy', item: id });
    return;
  }
  for (let i = 0; i < 12; i++) {
    const item = nextItem(world, bot);
    if (!item) return;
    const pick = [item, ...missingParts(world, unit, item)].find(
      (part) => whyNotBuy(world, unit, part) === null,
    );
    if (pick) {
      world.issue(unit.id, { type: 'buy', item: pick.id });
      continue;
    }
    if (whyNotBuy(world, unit, item) !== 'full') break;
    // Room for something better: the starter and the snacks have to go.
    const old = hero.items.findIndex(
      (piece) => piece?.def.group === 'starter' || piece?.def.group === 'consumable',
    );
    if (old < 0) return;
    world.issue(unit.id, { type: 'sell', index: old });
  }
  small(world, bot);
}

/** Snacks for the lane, and something against Lanterns for those who look after the eyes. */
function small(world: World, bot: Bot): void {
  const { unit, hero, skill } = bot;
  const has = (id: string) => hero.items.some((piece) => piece?.def.id === id);
  const free = hero.items.filter((piece) => piece === null).length;
  if (world.time < 900 && !has('glowroot') && free > 1 && hero.gold >= 100) {
    world.issue(unit.id, { type: 'buy', item: 'glowroot' });
    world.issue(unit.id, { type: 'buy', item: 'glowroot' });
    return;
  }
  const watcher = hero.role === 'support' || (hero.role === 'wild' && skill.macro >= 2);
  if (watcher && skill.macro >= 1 && world.time > 360 && !has('snuffer') && free > 0 && hero.gold >= 75)
    world.issue(unit.id, { type: 'buy', item: 'snuffer' });
}
