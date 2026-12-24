import { useState } from 'react';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { Glyph } from '../glyphs.tsx';
import { itemPicture } from '../pictures.ts';
import { text } from '../text.ts';
import css from './BagRow.module.css';
import { useMarket } from './market.ts';

const t = text.shop;

/** The own bag below the goods: sell, change places, take back. */
export function BagRow({ session }: { session: Session }) {
  const { bag, open, pick } = useMarket();
  const canUndo = useMatch((state) => state.view!.own.canUndo);
  const [chosen, setChosen] = useState(-1);
  const value = useMatch((state) => state.view!.own.items[chosen]?.value ?? 0);
  const item = bag[chosen];
  const sell = (index: number) => session.order({ type: 'sell', index });
  const click = (index: number) => {
    if (chosen >= 0 && chosen !== index && bag[chosen]) {
      session.order({ type: 'swap', from: chosen, to: index });
      setChosen(-1);
      return;
    }
    setChosen(chosen === index ? -1 : index);
    const owned = bag[index];
    if (owned) pick(owned.def);
  };
  return (
    <footer className={css.bag}>
      <h3>{t.bag}</h3>
      {bag.map((owned, i) => (
        <button
          // biome-ignore lint/suspicious/noArrayIndexKey: the place in the bag is the identity
          key={i}
          type="button"
          className={css.slot}
          aria-pressed={chosen === i}
          aria-label={owned ? text.items[owned.def.id].name : text.match.empty}
          onClick={() => click(i)}
          onContextMenu={() => owned && open && sell(i)}
        >
          {owned && <img src={itemPicture(owned.def.id)} alt="" draggable={false} />}
          {owned && owned.count > 1 && <b>{owned.count}</b>}
        </button>
      ))}
      <button
        type="button"
        className={css.action}
        disabled={!open || !item}
        onClick={() => {
          sell(chosen);
          setChosen(-1);
        }}
      >
        <Glyph name="gold" size={16} />
        {t.sell}
        {item && ` +${value}`}
      </button>
      <button
        type="button"
        className={css.action}
        disabled={!open || !canUndo}
        onClick={() => session.order({ type: 'undo' })}
      >
        <Glyph name="undo" size={17} />
        {t.undo}
      </button>
    </footer>
  );
}
