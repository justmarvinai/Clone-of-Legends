import { type DragEvent, memo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ITEM_KEYS } from '../../../sim/core/constants.ts';
import { useHud } from '../../game/hud.ts';
import { itemOf } from '../../game/kit.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { describeItem } from '../describe.ts';
import { Glyph } from '../glyphs.tsx';
import { itemPicture } from '../pictures.ts';
import { Tip, useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './Bag.module.css';
import { SlotKey, useKeyName, Waiting } from './Dial.tsx';
import { Common, stateOf } from './Hud.tsx';

const DRAG = 'text/slot';

/** Six items, gold, the Lantern and the way home. */
export function Bag({ session }: { session: Session }) {
  const items = useMatch(useShallow(({ view }) => view!.own.items.map((item) => item?.id ?? '')));
  const counts = useMatch(useShallow(({ view }) => view!.own.items.map((item) => item?.count ?? 0)));
  const abilities = useHud((state) => state.abilities);
  return (
    <div className={css.bag}>
      <div className={css.items}>
        {items.map((id, i) => {
          const ability = abilities.find(({ slot }) => slot === ITEM_KEYS[i]);
          const state = ability && stateOf(ability);
          return (
            <ItemSlot
              key={ITEM_KEYS[i]}
              index={i}
              id={id}
              count={counts[i]}
              hasKey={state !== undefined}
              remaining={state?.remaining ?? 0}
              duration={state?.duration ?? 0}
              session={session}
            />
          );
        })}
      </div>
      <div className={css.common}>
        <Common session={session} />
      </div>
      <Purse />
    </div>
  );
}

interface ItemSlotProps {
  index: number;
  id: string;
  count: number;
  hasKey: boolean;
  remaining: number;
  duration: number;
  session: Session;
}

const ItemSlot = memo(function ItemSlot(props: ItemSlotProps) {
  const { index, id, count, hasKey, remaining, duration, session } = props;
  const slot = ITEM_KEYS[index];
  const [hovered, hover] = useHover((on) => useHud.setState({ previewSlot: on && hasKey ? slot : null }));
  const item = id ? itemOf(id) : undefined;
  const drop = (event: DragEvent) => {
    const from = event.dataTransfer.getData(DRAG);
    if (from !== '' && Number(from) !== index) session.order({ type: 'swap', from: Number(from), to: index });
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the button inside does the work, this only takes dropped items
    <div
      className={css.item}
      data-empty={!item || undefined}
      onDragOver={(event) => event.preventDefault()}
      onDrop={drop}
      {...hover}
    >
      {item && (
        <button
          type="button"
          aria-label={text.items[id].name}
          draggable
          onDragStart={(event) => event.dataTransfer.setData(DRAG, String(index))}
          onClick={() => hasKey && session.press(slot)}
        >
          <img src={itemPicture(id)} alt="" draggable={false} data-waiting={remaining > 0 || undefined} />
          <Waiting remaining={remaining} duration={duration} />
        </button>
      )}
      {count > 1 && <b>{count}</b>}
      {hasKey && <SlotKey slot={slot} />}
      {hovered && item && <Tip about={describeItem(item)} align="right" />}
    </div>
  );
});

function Purse() {
  const [gold, open] = useMatch(useShallow(({ view }) => [Math.floor(view!.own.gold), view!.own.shopOpen]));
  const key = useKeyName('shop');
  return (
    <button
      type="button"
      className={css.purse}
      data-open={open || undefined}
      onClick={() => useMatch.setState(({ shopOpen }) => ({ shopOpen: !shopOpen }))}
    >
      <Glyph name="gold" size={18} />
      <b data-testid="gold">{gold}</b>
      <span>{text.shop.title}</span>
      <kbd>{key}</kbd>
    </button>
  );
}
