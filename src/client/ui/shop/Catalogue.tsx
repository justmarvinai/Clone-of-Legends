import { useState } from 'react';
import type { ItemDef, ItemGroup, ItemTag } from '../../../sim/core/items.ts';
import { goods, matches } from '../../game/shop.ts';
import { describeItem } from '../describe.ts';
import { text } from '../text.ts';
import css from './Catalogue.module.css';
import { Ware } from './Ware.tsx';

const t = text.shop;
const GROUPS: readonly ItemGroup[] = ['starter', 'consumable', 'boots', 'component', 'finished'];
const TAGS = Object.keys(text.itemTags) as ItemTag[];

/** Everything the search looks through. */
const words = new Map(
  goods.map((item) => {
    const { name, body, lines = [], use = '' } = describeItem(item);
    const tags = item.tags.map((tag) => text.itemTags[tag]);
    return [item, [name, body, use, ...lines, ...tags].join(' ')];
  }),
);

/** All goods by group, cheap ones first. */
export function Catalogue({ query }: { query: string }) {
  const [tag, setTag] = useState<ItemTag | null>(null);
  const found = goods.filter((item) => matches(item, words.get(item)!, query, tag));
  const inGroup = (group: ItemGroup): ItemDef[] =>
    found.filter((item) => item.group === group).sort((a, b) => a.cost - b.cost);
  return (
    <>
      <fieldset className={css.tags} aria-label={t.filter}>
        <button type="button" aria-pressed={tag === null} onClick={() => setTag(null)}>
          {t.everything}
        </button>
        {TAGS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={tag === id}
            onClick={() => setTag(tag === id ? null : id)}
          >
            {text.itemTags[id]}
          </button>
        ))}
      </fieldset>
      {found.length === 0 && <p className={css.nothing}>{t.nothing}</p>}
      {GROUPS.map((group) => {
        const items = inGroup(group);
        if (items.length === 0) return null;
        return (
          <section key={group} className={css.group}>
            <h3>{text.itemGroups[group]}</h3>
            <div>
              {items.map((item) => (
                <Ware key={item.id} item={item} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
