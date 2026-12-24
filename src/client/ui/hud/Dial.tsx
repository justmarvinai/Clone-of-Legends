import { type CSSProperties, memo } from 'react';
import type { Slot } from '../../../sim/core/constants.ts';
import { type AbilityDef, atRank } from '../../../sim/core/defs.ts';
import { useSettings } from '../../app/settings.ts';
import { useHud } from '../../game/hud.ts';
import { type ActionName, keyName, keysOf } from '../../input/bindings.ts';
import { describeAbility } from '../describe.ts';
import { Glyph } from '../glyphs.tsx';
import { Tip, useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './Dial.module.css';

export const percent = (share: number) =>
  ({ '--share': Math.min(1, Math.max(0, share)) }) satisfies CSSProperties;

const KEY_OF: Record<Slot, ActionName> = {
  Q: 'castQ',
  W: 'castW',
  E: 'castE',
  R: 'castR',
  D: 'castD',
  F: 'castF',
  L: 'lantern',
  B: 'recall',
  '1': 'item1',
  '2': 'item2',
  '3': 'item3',
  '4': 'item4',
  '5': 'item5',
  '6': 'item6',
};

export function useKeyName(name: ActionName): string {
  const own = useSettings((state) => state.keys);
  return keyName(keysOf(name, own)[0]);
}

export function SlotKey({ slot }: { slot: Slot }) {
  return <kbd className={css.key}>{useKeyName(KEY_OF[slot])}</kbd>;
}

/** The shadow that wanders around while something is not ready, and the seconds that are left. */
export function Waiting({ remaining, duration }: { remaining: number; duration: number }) {
  if (remaining <= 0) return null;
  return (
    <>
      <span className={css.shadow} style={percent(remaining / Math.max(0.01, duration))} />
      <span className={css.count}>{remaining >= 1 ? Math.ceil(remaining) : remaining.toFixed(1)}</span>
    </>
  );
}

interface DialProps {
  def: AbilityDef;
  slot: Slot;
  picture: string | undefined;
  size: 'large' | 'normal' | 'small';
  rank: number;
  remaining: number;
  duration: number;
  usable: boolean;
  /** Number of charges, for the Lantern. */
  charges?: number;
  learnable?: boolean;
  onLearn?: (slot: Slot) => void;
  onPress: (slot: Slot) => void;
}

/** One ability as a small sundial. */
export const Dial = memo(function Dial(props: DialProps) {
  const { def, slot, picture, size, rank, remaining, duration, usable, charges, learnable } = props;
  const [hovered, hover] = useHover((on) => useHud.setState({ previewSlot: on ? slot : null }));
  const waiting = remaining > 0;
  const state = rank === 0 ? 'locked' : waiting ? 'waiting' : usable ? 'ready' : 'blocked';
  return (
    <div className={css.dial} data-state={state} data-slot={slot} data-size={size} {...hover}>
      <button
        type="button"
        className={css.face}
        aria-label={describeAbility(def, rank).name}
        onClick={() => props.onPress(slot)}
      >
        <img src={picture} alt="" draggable={false} />
        <Waiting remaining={remaining} duration={duration} />
      </button>
      {charges !== undefined && <span className={css.charges}>{charges}</span>}
      <SlotKey slot={slot} />
      {def.maxRank > 1 && (
        <span className={css.ranks}>
          {Array.from({ length: def.maxRank }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed list of identical pips
            <i key={i} data-on={i < rank || undefined} />
          ))}
        </span>
      )}
      {learnable && (
        <button
          type="button"
          className={css.learn}
          aria-label={`${text.match.learn} ${slot}`}
          onClick={() => props.onLearn?.(slot)}
        >
          <Glyph name="plus" size={15} />
        </button>
      )}
      {hovered && <Tip about={describeAbility(def, rank)} facts={factsOf(def, rank)} />}
    </div>
  );
});

function factsOf(def: AbilityDef, rank: number): string[] {
  const cooldown = atRank(def.cooldown, rank);
  const mana = atRank(def.mana, rank);
  return [
    ...(cooldown >= 1 ? [`${text.cooldown} ${cooldown} ${text.seconds}`] : []),
    ...(mana > 0 ? [`${text.mana} ${mana}`] : []),
  ];
}
