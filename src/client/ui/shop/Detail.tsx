import type { ItemDef } from '../../../sim/core/items.ts';
import { itemOf } from '../../game/kit.ts';
import { becomes, isOwned, offerFor } from '../../game/shop.ts';
import { describeItem } from '../describe.ts';
import { Glyph } from '../glyphs.tsx';
import { itemPicture } from '../pictures.ts';
import { About } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './Detail.module.css';
import { useMarket } from './market.ts';
import { Ware } from './Ware.tsx';

const t = text.shop;

/** Everything about the picked item: what it does, what it is made of, what it becomes. */
export function Detail() {
  const { picked, bag, gold, open, buy } = useMarket();
  if (!picked)
    return (
      <aside className={css.detail}>
        <p className={css.hint}>{t.pick}</p>
      </aside>
    );
  const { price, reason } = offerFor(picked, bag, gold, open);
  const about = describeItem(picked);
  const next = becomes(picked);
  return (
    <aside className={css.detail}>
      <header>
        <img src={itemPicture(picked.id)} alt="" />
        <div>
          <h3>{about.name}</h3>
          <span className={css.price}>
            <Glyph name="gold" size={16} />
            <b>{price}</b>
            {price !== picked.cost && <s>{picked.cost}</s>}
          </span>
        </div>
      </header>
      <div className={css.about}>
        <About about={about} />
        {picked.family && <p className={css.family}>{t.one}</p>}
      </div>
      {picked.from && (
        <section>
          <h4>{t.parts}</h4>
          <Tree item={picked} root />
        </section>
      )}
      {next.length > 0 && (
        <section>
          <h4>{t.builds}</h4>
          <div className={css.next}>
            {next.map((item) => (
              <Ware key={item.id} item={item} size="small" />
            ))}
          </div>
        </section>
      )}
      <footer>
        {reason && <span role="status">{text.reject[reason]}</span>}
        <button type="button" disabled={reason !== null} onClick={() => buy(picked)}>
          {t.buy}
        </button>
      </footer>
    </aside>
  );
}

/** Parts of parts, as a tree. */
function Tree({ item, root }: { item: ItemDef; root?: boolean }) {
  const { bag } = useMarket();
  const parts = (item.from ?? []).map(itemOf).filter((part) => part !== undefined);
  return (
    <div className={css.tree} data-root={root || undefined}>
      {!root && (
        <span data-owned={isOwned(item.id, bag) || undefined}>
          <Ware item={item} size="small" />
        </span>
      )}
      {parts.length > 0 && (
        <div className={css.branches}>
          {parts.map((part, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the same part can be needed twice
            <Tree key={`${part.id}${i}`} item={part} />
          ))}
        </div>
      )}
    </div>
  );
}
