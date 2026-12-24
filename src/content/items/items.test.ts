import { describe, expect, it } from 'vitest';
import { ITEM_KEYS } from '../../sim/core/constants.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { applyItems } from '../../sim/systems/items.ts';
import { run } from '../../sim/testkit.ts';
import { content } from '../index.ts';
import { oaths } from '../oaths/index.ts';
import { act, place, startMatch, strike } from '../testkit.ts';

const items = new Map(content.items.map((item) => [item.id, item]));
const put = (item: ItemDef) => ({ def: item, count: 1, paid: item.cost });

describe('all items', () => {
  it('have unique ids and are made of parts that exist and cost less', () => {
    expect(items.size).toBe(content.items.length);
    for (const item of content.items) {
      const parts = (item.from ?? []).map((id) => items.get(id));
      expect(parts, item.id).not.toContain(undefined);
      const sum = parts.reduce((total, part) => total + part!.cost, 0);
      if (parts.length > 0) expect(item.cost, item.id).toBeGreaterThan(sum);
      expect(item.tags.length, item.id).toBeGreaterThan(0);
    }
  });

  it('do something and survive a fight', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'mid'],
      ['brannoch', 1, 'mid'],
      ['brannoch', 0, 'support'],
    ]);
    const [juno, foe, friend] = heroes;
    for (const unit of heroes) world.setLevel(unit, 9);
    for (const item of content.items) {
      expect(Boolean(item.mod || item.effect || item.active), item.id).toBe(true);
      for (const unit of heroes) {
        unit.alive = true;
        unit.respawnAt = 0;
        unit.health = unit.stats.health * 0.6;
        unit.mana = unit.stats.mana;
        unit.hero!.items = [put(item), null, null, null, null, null];
        applyItems(world, unit);
        for (const ability of unit.abilities) ability.readyAt = 0;
      }
      place(world, juno, 0, 2);
      place(world, foe, 3, 2);
      place(world, friend, 1, 4);
      world.issue(juno.id, { type: 'cast', slot: 'Q', x: foe.x, y: foe.y });
      world.issue(foe.id, { type: 'attack', target: juno.id });
      if (item.active)
        world.issue(friend.id, { type: 'cast', slot: ITEM_KEYS[0], x: juno.x, y: juno.y, target: juno.id });
      run(world, 0.6);
      world.issue(juno.id, { type: 'attack', target: foe.id });
      run(world, 0.7);
      for (const unit of heroes) {
        for (const value of [unit.health, unit.mana, unit.x, unit.y, ...Object.values(unit.stats)]) {
          expect(Number.isFinite(value), item.id).toBe(true);
        }
      }
    }
  });

  it('cut healing with the Rusted Pin and its four upgrades', () => {
    const upgrades = content.items.filter(({ from }) => from?.includes('rusted_pin'));
    expect(upgrades).toHaveLength(4);
    for (const item of [items.get('rusted_pin')!, ...upgrades]) {
      const { world, heroes } = startMatch([
        ['juno', 0, 'mid'],
        ['brannoch', 1, 'mid'],
      ]);
      const [juno, foe] = heroes;
      juno.hero!.items[0] = put(item);
      applyItems(world, juno);
      place(world, juno, 0, 2);
      place(world, foe, 3, 2);
      strike(world, foe, juno, 50);
      act(world, juno, { type: 'attack', target: foe.id }, 1);
      strike(world, juno, foe, 50, 'ability', 'magic');
      expect(
        foe.statuses.some(({ kind }) => kind === 'wound'),
        item.id,
      ).toBe(true);
    }
  });
});

describe('Oaths', () => {
  it('are 6 large and 12 small ones, and none of them breaks a fight', () => {
    expect(oaths.filter(({ rank }) => rank === 'major')).toHaveLength(6);
    expect(oaths.filter(({ rank }) => rank === 'minor')).toHaveLength(12);
    for (const { id } of oaths) {
      const { world, heroes } = startMatch(
        [
          ['juno', 0, 'mid'],
          ['brannoch', 1, 'mid'],
        ],
        { talismans: ['blink', 'stoneskin'], oaths: [id] },
      );
      const [juno, foe] = heroes;
      expect(juno.effects.some(({ key }) => key === `oath.${id}`)).toBe(true);
      place(world, juno, 0, 2);
      place(world, foe, 3, 2);
      world.issue(juno.id, { type: 'attack', target: foe.id });
      world.issue(foe.id, { type: 'attack', target: juno.id });
      run(world, 2);
      strike(world, juno, foe);
      act(world, juno, { type: 'stop' }, 0.5);
      for (const value of [juno.health, juno.mana, ...Object.values(juno.stats)]) {
        expect(Number.isFinite(value), id).toBe(true);
      }
    }
  });
});
