import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ItemDef } from '../../../sim/core/items.ts';
import { useSettings } from '../../app/settings.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { bagOf } from '../../game/shop.ts';
import { Glyph } from '../glyphs.tsx';
import { useKeyName } from '../hud/Dial.tsx';
import { text } from '../text.ts';
import { BagRow } from './BagRow.tsx';
import { Catalogue } from './Catalogue.tsx';
import { Detail } from './Detail.tsx';
import { type Market, MarketContext } from './market.ts';
import css from './ShopPanel.module.css';
import { Suggested } from './Suggested.tsx';

const t = text.shop;
type Tab = 'suggested' | 'all';

/** The market. Everybody can look at it anywhere, buying needs the Hearth. */
export function ShopPanel({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>('suggested');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<ItemDef | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const key = useKeyName('shop');
  const side = useSettings((state) => state.minimapSide);
  const [open, gold] = useMatch(
    useShallow(({ view }) => [view!.own.shopOpen, Math.floor(view!.own.gold)] as const),
  );
  // Items arrive as new objects with every report, but only change when something is bought.
  const content = useMatch(({ view }) =>
    view!.own.items.map((item) => (item ? `${item.id}:${item.count}` : '')).join(),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: `content` says when the bag has changed
  const bag = useMemo(() => bagOf(useMatch.getState().view!.own.items), [content]);

  const market = useMemo<Market>(
    () => ({
      bag,
      gold,
      open,
      picked,
      pick: setPicked,
      buy: (item) => session.order({ type: 'buy', item: item.id }),
    }),
    [bag, gold, open, picked, session],
  );

  useEffect(() => {
    // Ctrl+F or Enter jump to the search, as in every shop.
    const jump = (event: KeyboardEvent) => {
      if (!(event.code === 'KeyF' && (event.ctrlKey || event.metaKey)) && event.code !== 'Enter') return;
      if (event.target === search.current || event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', jump);
    return () => window.removeEventListener('keydown', jump);
  }, []);

  return (
    <MarketContext value={market}>
      <section
        className={css.shop}
        data-minimap={side}
        data-own-clicks
        data-testid="shop"
        aria-label={t.title}
      >
        <header>
          <h2>{t.title}</h2>
          <nav>
            {(['suggested', 'all'] as const).map((id) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
                {t[id]}
              </button>
            ))}
          </nav>
          <label className={css.search}>
            <Glyph name="search" size={17} />
            <input
              ref={search}
              type="search"
              value={query}
              placeholder={t.searchHint}
              aria-label={t.search}
              onChange={(event) => {
                setQuery(event.target.value);
                if (event.target.value) setTab('all');
              }}
            />
          </label>
          <span className={css.gold}>
            <Glyph name="gold" size={20} />
            {gold}
          </span>
          <button
            type="button"
            className={css.close}
            aria-label={t.close}
            onClick={() => useMatch.setState({ shopOpen: false })}
          >
            <kbd>{key}</kbd>
            <Glyph name="close" size={17} />
          </button>
        </header>
        <div className={css.goods}>{tab === 'suggested' ? <Suggested /> : <Catalogue query={query} />}</div>
        <Detail />
        <BagRow session={session} />
        <p className={css.state} data-open={open || undefined}>
          {open ? t.open : t.closed}
        </p>
      </section>
    </MarketContext>
  );
}
