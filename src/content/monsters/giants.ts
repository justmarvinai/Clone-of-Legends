/** Siegeback, the Colossus and the Eclipse: monsters for more than one. */
import { abilityDamage, burst, enemiesInCircle, enemiesInCone } from '../../sim/abilities/blocks.ts';
import { type AbilityDef, type AttackDef, emptyStats, type UnitDef } from '../../sim/core/defs.ts';
import type { EffectDef } from '../../sim/core/effects.ts';
import { distance } from '../../sim/core/math.ts';
import { abilityIn, type Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { push } from '../../sim/systems/motion.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { ram } from '../armies/march.ts';
import { defend, nature } from './nature.ts';

/** Giants shrug off control. */
const giant: EffectDef = {
  ...nature,
  id: 'monster.giant',
  mod: { flat: { tenacity: 0.8, slowResist: 0.7 } },
};

const blow: AttackDef = { windup: 0.45, projectileSpeed: 0, visual: 'monster.blow' };

/** Uses an ability when it is ready and enough foes stand where it strikes. */
function use(world: World, unit: Unit, slot: 'Q' | 'W', foe: Unit, reach: number): boolean {
  const ability = abilityIn(unit, slot);
  if (!ability || ability.readyAt > world.time) return false;
  if (distance(unit.x, unit.y, foe.x, foe.y) - foe.def.radius > reach) return false;
  world.issue(unit.id, { type: 'cast', slot, x: foe.x, y: foe.y });
  return true;
}

/** Hits the ground around itself: damage and a short stumble. */
const stomp: AbilityDef = {
  id: 'monster.stomp',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [7],
  mana: [0],
  windup: 0.9,
  values: { radius: [4.4], damage: [1.3], slow: [0.45], slowTime: [1.2] },
  onRelease({ world, caster, value }) {
    burst(world, caster, 'monster.stomp', value('radius'));
    for (const unit of enemiesInCircle(world, caster, caster.x, caster.y, value('radius'))) {
      const amount = caster.stats.attack * value('damage');
      applyStatus(world, unit, 'slow', value('slowTime'), caster, value('slow'));
      abilityDamage(world, caster, unit, { amount, type: 'physical', visual: 'monster.stomp', area: true });
    }
  },
};

/** A wide sweep in front that throws people back. */
const sweep: AbilityDef = {
  id: 'monster.sweep',
  targeting: { shape: 'cone', range: 'range', spread: 'spread' },
  maxRank: 1,
  cooldown: [11],
  mana: [0],
  windup: 1,
  values: { range: [6.5], spread: [1.7], damage: [1.2], push: [2.6] },
  onRelease({ world, caster, dirX, dirY, value }) {
    burst(world, caster, 'monster.sweep', value('range'), { x: caster.x, y: caster.y, dirX, dirY });
    for (const unit of enemiesInCone(world, caster, dirX, dirY, value('range'), value('spread'))) {
      const gap = distance(caster.x, caster.y, unit.x, unit.y) || 1;
      const awayX = (unit.x - caster.x) / gap;
      const awayY = (unit.y - caster.y) / gap;
      push(world, unit, awayX, awayY, value('push'), 0.4, 0.7);
      const amount = caster.stats.attack * value('damage');
      abilityDamage(world, caster, unit, { amount, type: 'physical', visual: 'monster.sweep', area: true });
    }
  },
};

/** Darkness falls on the place where somebody stands. Walk out of it in time. */
const nightfall: AbilityDef = {
  id: 'monster.nightfall',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 1,
  cooldown: [8],
  mana: [0],
  windup: 1.1,
  values: { range: [12], radius: [3], damage: [1.5] },
  onRelease({ world, caster, x, y, value }) {
    burst(world, caster, 'monster.nightfall', value('radius'), { x, y });
    for (const unit of enemiesInCircle(world, caster, x, y, value('radius'))) {
      const amount = caster.stats.attack * value('damage');
      abilityDamage(world, caster, unit, { amount, type: 'magic', visual: 'monster.nightfall', area: true });
    }
  },
};

const lairThink = (world: World, unit: Unit): void =>
  defend(world, unit, 8, (w, self, foe) => use(w, self, 'Q', foe, 3.6));

const eclipseThink = (world: World, unit: Unit): void =>
  defend(world, unit, 7, (w, self, foe) => use(w, self, 'W', foe, 4.5) || use(w, self, 'Q', foe, 11));

/** How far the Colossus lets itself be led away from its path. */
const STRIDE = 8;

/** Walks from hollow to hollow, rests there, and defends itself on the way. */
function colossusThink(world: World, unit: Unit): void {
  const { memory } = unit;
  const { match } = world.map;
  if (!match || memory.awake) {
    defend(world, unit, STRIDE, (w, self, foe) => use(w, self, 'W', foe, 3.8) || use(w, self, 'Q', foe, 5));
    return;
  }
  const { patrol } = match;
  const count = patrol.length / 2;
  if (memory.returning) {
    defend(world, unit, STRIDE);
    return;
  }
  // Home moves along, so that every fight takes place where it stands.
  memory.homeX = unit.x;
  memory.homeY = unit.y;
  if (world.time < memory.restUntil) return;
  const at = memory.step ?? (memory.heading > 0 ? 0 : count - 1);
  if (distance(unit.x, unit.y, patrol[at * 2], patrol[at * 2 + 1]) < 1.6) {
    const next = at + memory.heading;
    if (next < 0 || next >= count) {
      memory.heading = -memory.heading;
      memory.restUntil = world.time + match.rules.colossus.rest;
      world.issue(unit.id, { type: 'stop' });
      return;
    }
    memory.step = next;
    world.issue(unit.id, { type: 'move', x: patrol[next * 2], y: patrol[next * 2 + 1] });
  } else if (unit.order !== 'move') {
    memory.step = at;
    world.issue(unit.id, { type: 'move', x: patrol[at * 2], y: patrol[at * 2 + 1] });
  }
}

const tamed = (side: 'dawn' | 'dusk'): UnitDef => ({
  id: `siegeback.${side}`,
  look: 'siegeback',
  kind: 'monster',
  radius: 1.9,
  height: 4.2,
  base: {
    ...emptyStats(),
    health: 1900,
    attack: 210,
    attackSpeed: 0.45,
    range: 1,
    moveSpeed: 3.7,
    armor: 45,
    resist: 45,
  },
  growth: { health: 210, attack: 14 },
  worth: { gold: 80, xp: 100 },
  towerShare: 0.055,
  attack: blow,
  abilities: {},
  think: ram,
});

export const giants: readonly UnitDef[] = [
  {
    id: 'siegeback',
    kind: 'monster',
    radius: 2.1,
    height: 4.2,
    base: {
      ...emptyStats(),
      health: 3600,
      attack: 84,
      attackSpeed: 0.5,
      range: 1.2,
      moveSpeed: 4.2,
      armor: 45,
      resist: 35,
    },
    growth: { health: 340, attack: 9 },
    worth: { gold: 100, xp: 200, xpGrowth: 10 },
    attack: blow,
    abilities: { Q: stomp },
    passive: giant,
    think: lairThink,
  },
  tamed('dawn'),
  tamed('dusk'),
  {
    id: 'colossus',
    kind: 'monster',
    radius: 2.3,
    height: 7.5,
    base: {
      ...emptyStats(),
      health: 3300,
      attack: 78,
      attackSpeed: 0.5,
      range: 1.6,
      moveSpeed: 2.6,
      armor: 35,
      resist: 35,
    },
    growth: { health: 620, attack: 13 },
    worth: { gold: 25, xp: 100 },
    attack: blow,
    abilities: { Q: sweep, W: stomp },
    passive: giant,
    think: colossusThink,
  },
  {
    id: 'eclipse',
    kind: 'monster',
    radius: 3,
    height: 6,
    base: {
      ...emptyStats(),
      health: 5200,
      attack: 130,
      attackSpeed: 0.55,
      range: 2,
      moveSpeed: 3.6,
      armor: 70,
      resist: 60,
    },
    growth: { health: 480, attack: 13 },
    worth: { gold: 25, xp: 200 },
    attack: blow,
    abilities: { Q: nightfall, W: { ...stomp, id: 'monster.wings', cooldown: [13] } },
    passive: giant,
    think: eclipseThink,
  },
];
