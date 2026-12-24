import { describe, expect, it } from 'vitest';
import { respawnTime } from '../../sim/systems/economy.ts';
import { saleValue } from '../../sim/systems/shop.ts';
import { ofType, run } from '../../sim/testkit.ts';
import { act, place, skipTo, startMatch, strike } from '../testkit.ts';
import { rules } from './rules.ts';

const bag = (unit: { hero: { items: ({ def: { id: string } } | null)[] } | null }) =>
  unit.hero!.items.map((item) => item?.def.id ?? null);

describe('income and levels', () => {
  it('starts with gold and one skill point, and pays from the first minute on', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    expect(juno.hero).toMatchObject({ gold: rules.startGold, points: 1 });
    run(world, 1);
    expect(juno.hero!.gold).toBe(rules.startGold);
    skipTo(world, rules.income.from);
    run(world, 5);
    expect(juno.hero!.gold).toBeCloseTo(rules.startGold + 5 * rules.income.perSecond, 0);
  });

  it('spends skill points only where the level allows it', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    const rank = (slot: string) => juno.abilities.find((ability) => ability.slot === slot)!.rank;
    act(world, juno, { type: 'skill', slot: 'R' });
    expect([rank('R'), juno.hero!.points]).toEqual([0, 1]);
    act(world, juno, { type: 'skill', slot: 'Q' });
    act(world, juno, { type: 'skill', slot: 'W' });
    expect([rank('Q'), rank('W'), juno.hero!.points]).toEqual([1, 0, 0]);
  });

  it('a rank gained during a wind-up never leaves a debt of mana', () => {
    const { world, heroes } = startMatch([['juno', 0, 'mid']]);
    const [juno] = heroes;
    act(world, juno, { type: 'skill', slot: 'Q' });
    juno.level = 3;
    juno.hero!.points = 1;
    // Away from the Hearth, which would refill it at once.
    place(world, juno, 0, 2);
    world.step();
    // Enough for the first rank, not enough for the second.
    juno.mana = 41;
    act(world, juno, { type: 'cast', slot: 'Q', x: juno.x + 5, y: juno.y });
    expect(juno.cast).not.toBeNull();
    act(world, juno, { type: 'skill', slot: 'Q' });
    for (let tick = 0; tick < 40; tick++) {
      world.step();
      expect(juno.mana).toBeGreaterThanOrEqual(0);
    }
    expect(juno.cast).toBeNull();
  });

  it('gives gold for the last hit and experience to everybody close', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'low'],
      ['brannoch', 0, 'support'],
      ['brannoch', 0, 'high'],
    ]);
    const [juno, near, far] = heroes;
    const minion = world.spawn({ def: 'slinger.dusk', team: 1, x: 0, y: -60 });
    place(world, juno, -5, -60);
    place(world, near, -6, -62);
    strike(world, juno, minion);
    expect(juno.hero!.gold).toBe(rules.startGold + minion.def.worth!.gold);
    expect(juno.hero!.lastHits).toBe(1);
    expect(near.hero!.gold).toBe(rules.startGold);
    expect(juno.hero!.experience).toBeCloseTo(minion.def.worth!.xp * rules.experience.shares[0]);
    expect(near.hero!.experience).toBe(juno.hero!.experience);
    expect(far.hero!.experience).toBe(0);
  });
});

describe('takedowns', () => {
  it('pays the killer, the helpers and the first one extra, then sends the victim home', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'low'],
      ['brannoch', 0, 'support'],
      ['juno', 1, 'low'],
    ]);
    const [juno, helper, victim] = heroes;
    for (const unit of heroes) place(world, unit, unit.team * 4, -60);
    strike(world, helper, victim, 50);
    strike(world, juno, victim);
    const [note] = ofType(world.events, 'takedown');
    expect(note).toMatchObject({ victim: victim.id, killer: juno.id, helpers: [helper.id], first: true });
    expect(juno.hero!.gold).toBe(rules.startGold + rules.bounty.base + rules.bounty.first);
    expect(helper.hero!.gold).toBe(rules.startGold + rules.bounty.base * rules.bounty.assists);
    expect([juno.hero!.kills, helper.hero!.assists, victim.hero!.deaths]).toEqual([1, 1, 1]);
    const wait = respawnTime(rules, 1, world.time);
    run(world, wait - 0.2);
    expect(victim.alive).toBe(false);
    run(world, 0.4);
    expect(victim.alive).toBe(true);
    expect(Math.hypot(victim.x - victim.spawn.x, victim.y - victim.spawn.y)).toBeLessThan(0.5);
  });

  it('makes winners worth more and losers worth less', () => {
    const { world, heroes } = startMatch([
      ['juno', 0, 'low'],
      ['juno', 1, 'low'],
    ]);
    const [a, b] = heroes;
    const income: number[] = [];
    for (let i = 0; i < 4; i++) {
      const before = a.hero!.gold;
      strike(world, a, b);
      income.push(a.hero!.gold - before);
      run(world, 12);
    }
    expect(income).toEqual([400, 300, 260, 220]);
    const before = b.hero!.gold;
    strike(world, b, a);
    expect(b.hero!.gold - before).toBe(rules.bounty.base + 3 * rules.bounty.perStreak);
  });

  it('lets respawn times grow with level and time, up to a limit', () => {
    expect(respawnTime(rules, 1, 0)).toBeLessThan(9);
    expect(respawnTime(rules, 16, 0)).toBeGreaterThan(35);
    expect(respawnTime(rules, 16, 3000)).toBe(rules.death.cap);
  });
});

describe('shop', () => {
  it('takes owned parts off the price and out of the bag', () => {
    const { world, heroes } = startMatch([['juno', 0, 'low']]);
    const [juno] = heroes;
    const hero = juno.hero!;
    hero.gold = 5000;
    act(world, juno, { type: 'buy', item: 'whetted_shard' });
    act(world, juno, { type: 'buy', item: 'whetted_shard' });
    expect(hero.gold).toBe(4300);
    act(world, juno, { type: 'buy', item: 'heavy_maul_head' });
    expect(hero.gold).toBe(3800);
    expect(bag(juno)).toEqual(['heavy_maul_head', null, null, null, null, null]);
    expect(juno.stats.attack).toBeGreaterThan(juno.def.base.attack + 30);
    expect(saleValue(world, hero.items[0]!)).toBe(1200 * rules.shop.sellShare);
  });

  it('gives everything back until the champion leaves', () => {
    const { world, heroes } = startMatch([['juno', 0, 'low']]);
    const [juno] = heroes;
    const attack = juno.stats.attack;
    act(world, juno, { type: 'buy', item: 'whetted_shard' });
    act(world, juno, { type: 'sell', index: 0 });
    expect(juno.hero!.gold).toBeLessThan(500);
    act(world, juno, { type: 'undo' });
    act(world, juno, { type: 'undo' });
    expect(juno.hero!.gold).toBe(500);
    expect(bag(juno).every((item) => item === null)).toBe(true);
    expect(juno.stats.attack).toBe(attack);
    act(world, juno, { type: 'buy', item: 'whetted_shard' });
    place(world, juno, -90, 0);
    run(world, 0.1);
    expect(juno.hero!.undo).toHaveLength(0);
  });

  it('explains every refusal', () => {
    const { world, heroes } = startMatch([['juno', 0, 'low']]);
    const [juno] = heroes;
    const reason = (item: string) => ofType(act(world, juno, { type: 'buy', item }), 'refused')[0]?.reason;
    expect(reason('sunsplitter')).toBe('gold');
    juno.hero!.gold = 20000;
    expect(reason('worn_boots')).toBeUndefined();
    expect(reason('worn_boots')).toBe('unique');
    expect(reason('fletchers_boots')).toBeUndefined();
    expect(reason('pilgrim_boots')).toBe('unique');
    for (let i = 0; i < 5; i++) expect(reason('whetted_shard')).toBeUndefined();
    expect(reason('hide_wrap')).toBe('full');
    // Room is made by the parts themselves.
    expect(reason('heavy_maul_head')).toBeUndefined();
    place(world, juno, 0, 0);
    expect(reason('hide_wrap')).toBe('shop');
  });

  it('stacks consumables and takes one away per use', () => {
    const { world, heroes } = startMatch([['juno', 0, 'low']]);
    const [juno] = heroes;
    act(world, juno, { type: 'buy', item: 'glowroot' });
    act(world, juno, { type: 'buy', item: 'glowroot' });
    expect(juno.hero!.items[0]).toMatchObject({ count: 2 });
    place(world, juno, -60, 0);
    juno.health = 200;
    act(world, juno, { type: 'cast', slot: '1', x: 0, y: 0 }, 6);
    expect(juno.health).toBeGreaterThan(230);
    expect(juno.hero!.items[0]).toMatchObject({ count: 1 });
  });
});
