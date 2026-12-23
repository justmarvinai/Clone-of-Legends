import type { ItemDef } from '../../../sim/core/items.ts';
import { isOwned, offerFor } from '../../game/shop.ts';
import { itemPicture } from '../pictures.ts';
import { text } from '../text.ts';
import { useMarket } from './market.ts';
import css from './Ware.module.css';

interface WareProps {
  item: ItemDef;
  size?: 'small' | 'normal' | 'large';
  /** Shows the name next to the picture. */
  named?: boolean;
}

/** One thing on the shelf. A click shows it, a right click or double click buys it. */
export function Ware({ item, size = 'normal', named }: WareProps) {
  const { bag, gold, open, picked, pick, buy } = useMarket();
  const { price, reason } = offerFor(item, bag, gold, true);
  const { name } = text.items[item.id];
  return (
    <button
      type="button"
      className={css.ware}
      data-size={size}
      data-affordable={(open && reason === null) || undefined}
      data-short={reason === 'gold' || undefined}
      data-owned={isOwned(item.id, bag) || undefined}
      aria-pressed={picked === item}
      aria-label={`${name}, ${price}`}
      title={named ? undefined : name}
      onClick={() => pick(item)}
      onDoubleClick={() => buy(item)}
      onContextMenu={() => {
        pick(item);
        buy(item);
      }}
    >
      <img src={itemPicture(item.id)} alt="" draggable={false} />
      {named && <span>{name}</span>}
      <b>{price}</b>
    </button>
  );
}
