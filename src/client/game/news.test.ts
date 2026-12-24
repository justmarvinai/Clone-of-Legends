import { describe, expect, it } from 'vitest';
import type { NewsKind } from '../../sim/core/events.ts';
import type { HeroView, MatchView } from '../../worker/protocol.ts';
import type { FeedEntry, News } from './match.ts';
import { countSigils, current, headline, listed, nameOf } from './news.ts';

const hero = (id: number, team: 0 | 1, def: string, role: HeroView['role']) =>
  ({ id, team, def, role }) as HeroView;
const heroes = [hero(1, 0, 'juno', 'low'), hero(2, 0, 'brannoch', 'support'), hero(6, 1, 'brannoch', 'high')];
const view = (time: number) => ({ time, heroes }) as MatchView;

const takedown = (change: Partial<Extract<News, { kind: 'takedown' }>>): News => ({
  kind: 'takedown',
  victim: 6,
  killer: 2,
  helpers: [],
  run: 1,
  ended: 0,
  first: false,
  ...change,
});
const say = (news: News) => headline(news, view(100), 1, 0);

describe('headlines', () => {
  it('tell champions of the same kind apart by their role', () => {
    expect(nameOf(heroes[0], heroes)).toBe('Juno');
    expect(nameOf(heroes[1], heroes)).not.toBe(nameOf(heroes[2], heroes));
  });

  it('stay quiet about ordinary takedowns of others, but not about those of the player', () => {
    expect(say(takedown({}))).toBeNull();
    expect(say(takedown({ killer: 1 }))).toMatchObject({ tone: 'good' });
    expect(say(takedown({ killer: 0 }))).toMatchObject({ weight: 1 });
  });

  it('get louder for the first takedown, for streaks and for their end', () => {
    expect(say(takedown({ first: true }))).toMatchObject({ weight: 3 });
    const texts = [3, 4, 5, 6, 12].map((run) => say(takedown({ run }))?.text);
    expect(new Set(texts.slice(0, 4)).size).toBe(4);
    expect(texts[4]).toBe(texts[3]);
    expect(say(takedown({ ended: 5 }))?.text).toContain('Brannoch');
  });

  it('are good or bad from the side of the player', () => {
    expect(say(takedown({ killer: 6, victim: 1, run: 3 }))?.tone).toBe('bad');
    const tower = { kind: 'fallen', def: 'tower.outer.dusk', tier: 0, lane: 1, killer: 0 } as const;
    expect(say({ ...tower, team: 1 })?.tone).toBe('good');
    expect(say({ ...tower, team: 0 })?.tone).toBe('bad');
  });

  it('exist for everything the rules can announce', () => {
    const kinds: Record<NewsKind, true> = {
      start: true,
      waves: true,
      colossusUp: true,
      colossusDown: true,
      sigil: true,
      siegebackUp: true,
      siegebackDown: true,
      eclipseSoon: true,
      eclipseUp: true,
      eclipseDown: true,
      eclipseOver: true,
    };
    for (const news of Object.keys(kinds) as NewsKind[]) {
      const line = say({ kind: 'news', news, team: 0, detail: 'flint' });
      expect(line?.text, news).toBeTruthy();
      expect(line?.text).not.toMatch(/[{}]/);
    }
  });
});

describe('feed', () => {
  const at = (time: number, id: number, news: News): FeedEntry => ({ ...news, id, at: time });

  it('lists only the last falls, for a while', () => {
    const feed = [
      at(80, 1, takedown({})),
      at(95, 2, takedown({})),
      at(96, 3, { kind: 'relit', team: 0, lane: 1 }),
      at(97, 4, takedown({})),
      at(98, 5, takedown({})),
    ];
    expect(listed(feed, 100, 9, 5).map(({ id }) => id)).toEqual([2, 4, 5]);
    expect(listed(feed, 100, 9, 2).map(({ id }) => id)).toEqual([4, 5]);
  });

  it('shows the most important news first, the newest among equals, and then falls silent', () => {
    const feed = [
      at(97, 1, takedown({ first: true })),
      at(98, 2, takedown({ killer: 1 })),
      at(99, 3, takedown({ run: 3 })),
    ];
    expect(current(feed, view(99), 1, 0, 3)?.id).toBe(1);
    expect(current(feed, view(100.5), 1, 0, 3)?.id).toBe(3);
    expect(current(feed, view(105), 1, 0, 3)).toBeNull();
  });

  it('counts Sigils', () => {
    expect(countSigils(['lens', 'bark', 'lens'])).toEqual([
      { id: 'lens', count: 2 },
      { id: 'bark', count: 1 },
    ]);
  });
});
