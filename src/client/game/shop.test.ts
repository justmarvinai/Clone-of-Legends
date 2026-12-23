import { describe, expect, it } from 'vitest';
import { presetOf } from '../../content/champions/presets.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { SimHost } from '../../worker/host.ts';
import { describeItem } from '../ui/describe.ts';
import { itemOf } from './kit.ts';
import {
  type Bag,
  bagOf,
  becomes,
  goods,
  isOwned,
  matches,
  missingParts,
  offerFor,
  stepsOf,
} from './shop.ts';

const item = (id: string) => itemOf(id)!;
const bag = (...ids: string[]): Bag =>
  Array.from({ length: 6 }, (_, i) => (ids[i] ? { def: item(ids[i]), count: 1, paid: 0 } : null));

describe('shop offers', () => {
  it('take off the parts in the bag and say what is missing', () => {
    const target = item('sunsplitter');
    const full = offerFor(target, bag(), 9999, true);
    expect(full).toMatchObject({ price: target.cost, parts: [], reason: null });
    const part = item(target.from![0]);
    const cheaper = offerFor(target, bag(part.id), target.cost - part.cost, true);
    expect(cheaper).toMatchObject({ price: target.cost - part.cost, parts: [0], reason: null });
    expect(offerFor(target, bag(part.id), cheaper.price - 1, true).reason).toBe('gold');
    expect(offerFor(target, bag(part.id), 9999, false).reason).toBe('shop');
  });

  it('agree with the simulation for every item and many bags', () => {
    const seat = { team: 0 as const, role: 'low' as const, ...presetOf('juno').loadout('low') };
    const host = new SimHost({ seed: 1, map: 'meridian', champion: 'juno', level: 1, seat });
    const hero = host.player.hero!;
    const bags = [
      [],
      ['worn_boots', 'glowroot'],
      ['apprentice_blade', 'whetted_shard', 'splitwood_limb', 'keen_eyeglass'],
      ['fletchers_boots', 'whetted_shard', 'whetted_shard', 'keen_eyeglass', 'splitwood_limb', 'red_thread'],
      ['pilgrim_boots', 'red_thread', 'last_lamp', 'sunsplitter', 'iron_choir', 'millstone'],
    ];
    let seq = 0;
    for (const ids of bags) {
      for (const gold of [360, 1300, 5000]) {
        for (const good of goods) {
          hero.items = bag(...ids).map((owned) => owned && { ...owned });
          hero.gold = gold;
          const before = hero.items.map(
            (owned) => owned && { id: owned.def.id, count: owned.count, value: 0 },
          );
          const offer = offerFor(good, bagOf(before), gold, true);
          host.command(++seq, { type: 'buy', item: good.id });
          const { events, buffer } = host.tick();
          const refused = events.find(
            (event): event is SimEvent & { type: 'refused' } => event.type === 'refused',
          );
          const where = `${good.id} with ${gold} gold and ${ids}`;
          expect(refused?.reason ?? null, where).toBe(offer.reason);
          if (!offer.reason) expect(Math.round(gold - hero.gold), where).toBe(offer.price);
          host.recycle(buffer);
        }
      }
    }
  });
});

describe('finding things', () => {
  const words = (id: string) => {
    const { name, body, lines = [] } = describeItem(item(id));
    return [name, body, ...lines].join(' ');
  };
  const find = (query: string, tag: Parameters<typeof matches>[3] = null) =>
    goods.filter((good) => matches(good, words(good.id), query, tag)).map(({ id }) => id);

  it('looks through names and stats, in any order of words and any case', () => {
    expect(find('SUNSPL')).toEqual(['sunsplitter']);
    expect(find('critical attack')).toContain('sunsplitter');
    expect(find('attack critical ')).toEqual(find('critical attack'));
    expect(find('')).toHaveLength(goods.length);
    expect(find('no such thing')).toEqual([]);
  });

  it('filters by kind', () => {
    for (const id of find('', 'crit')) expect(item(id).tags).toContain('crit');
    expect(find('', 'crit')).toContain('sunsplitter');
  });

  it('never offers what cannot be bought', () => {
    expect(goods.some(({ cost }) => cost <= 0)).toBe(false);
  });
});

describe('the plan', () => {
  const build = presetOf('juno').build('low');

  it('marks the first missing item as the next one', () => {
    expect(stepsOf(build, bag()).findIndex((step) => step.next)).toBe(0);
    const steps = stepsOf(build, bag('worn_boots'));
    expect(steps[0]).toMatchObject({ owned: true, next: false });
    expect(steps.filter((step) => step.next)).toHaveLength(1);
    expect(steps[1].next).toBe(true);
  });

  it('counts parts that were already built into something', () => {
    expect(isOwned('worn_boots', bag('fletchers_boots'))).toBe(true);
    expect(isOwned('fletchers_boots', bag('worn_boots'))).toBe(false);
  });

  it('only exists of things that are for sale', () => {
    for (const champion of ['juno', 'brannoch']) {
      for (const role of ['high', 'wild', 'mid', 'low', 'support'] as const) {
        const { start, items } = presetOf(champion).build(role);
        for (const id of [...start, ...items]) expect(goods, id).toContain(itemOf(id));
        const price = start.reduce((sum, id) => sum + item(id).cost, 0);
        expect(price, `${champion} ${role}`).toBeLessThanOrEqual(500);
      }
    }
  });

  it('lists every missing part once, without those in the bag', () => {
    const target = item('sunsplitter');
    const all = missingParts(target, bag()).map(({ id }) => id);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toEqual(expect.arrayContaining([...target.from!]));
    const once = target.from!.find((id) => target.from!.filter((other) => other === id).length === 1)!;
    const left = missingParts(target, bag(once)).map(({ id }) => id);
    expect(left.length).toBeLessThan(all.length);
  });

  it('knows what a part becomes', () => {
    const part = item('sunsplitter').from![0];
    expect(becomes(item(part)).map(({ id }) => id)).toContain('sunsplitter');
  });
});
