import { useShallow } from 'zustand/react/shallow';
import { FLAG } from '../../../worker/protocol.ts';
import { useHud } from '../../game/hud.ts';
import { useMatch } from '../../game/match.ts';
import { describeEffect } from '../describe.ts';
import { Glyph, type GlyphName } from '../glyphs.tsx';
import { icons, itemPicture, oathPictures } from '../pictures.ts';
import { Tip, useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './Badges.module.css';
import { percent } from './Dial.tsx';

/** Pictures of badges: the item they come from, or a drawn sign. */
const PICTURES: Record<string, string | undefined> = {
  'buff.glowroot': itemPicture('glowroot'),
  'buff.second_wind': itemPicture('second_wind_harness'),
  'buff.umbrella': itemPicture('shared_umbrella'),
  'buff.lullaby': itemPicture('lullaby_chain'),
  'buff.tether': itemPicture('tether_knot'),
  'buff.drum': itemPicture('marchers_drum'),
  'debuff.crack': itemPicture('sunsplitter'),
  'debuff.tally': itemPicture('tallymark_bow'),
  'debuff.page': itemPicture('butchers_almanac'),
  'debuff.stripped': itemPicture('butchers_almanac'),
  'debuff.watched': oathPictures.patient_eye,
};
/** What a champion leaves behind shows the ability it comes from, when the names differ. */
const FROM: Record<string, string> = {
  'ysolde.instalments': 'ysolde.escrow',
  'ysolde.pursuit': 'ysolde.foreclosure',
  'kessrith.ambush': 'kessrith.snuff',
  'kessrith.night_teeth': 'kessrith.lights_out',
  'kessrith.lost': 'kessrith.lights_out',
  'vespera.ink': 'vespera.annotated',
  'oona.guided': 'oona.light_the_way',
  'oona.dazzled': 'oona.festival_night',
  'nim.double': 'nim.double_or_nothing',
  'okko.loaded': 'okko.hot_rivets',
  'okko.softened': 'okko.hot_rivets',
  'okko.launching': 'okko.launch_day',
  'bastian.fold': 'bastian.gather_round',
};
const GLYPHS: Record<string, GlyphName> = {
  'buff.wildfire': 'flame',
  'buff.wellspring': 'drop',
  'buff.moss': 'leaf',
  'buff.hearthwind': 'gale',
  'buff.eclipse': 'eclipse',
  'debuff.burning': 'flame',
};

const STATES = [
  [FLAG.stunned, text.states.stunned],
  [FLAG.airborne, text.states.airborne],
  [FLAG.rooted, text.states.rooted],
  [FLAG.silenced, text.states.silenced],
  [FLAG.slowed, text.states.slowed],
] as const;

/** Buffs, burns and Sigils of the own champion, and what stops it right now. */
export function Badges() {
  const [effects, now] = useMatch(useShallow(({ view }) => [view!.own.effects, view!.time]));
  const flags = useHud((state) => state.flags);
  const [, state] = STATES.find(([flag]) => flags & flag) ?? [];
  const cover = flags & FLAG.hidden ? text.states.hidden : flags & FLAG.brush ? text.states.brush : undefined;
  return (
    <div className={css.row}>
      {effects.map(({ id, stacks, badge, until, length }, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two marks of the same kind can come from two enemies
        <Badge key={`${id}${i}`} id={id} stacks={stacks} kind={badge} left={until - now} length={length} />
      ))}
      {state && <span className={css.state}>{state}</span>}
      {!state && cover && (
        <span className={css.state} data-good>
          {cover}
        </span>
      )}
    </div>
  );
}

interface BadgeProps {
  id: string;
  stacks: number;
  kind: 'good' | 'bad';
  /** Seconds, only meaningful with a length. */
  left: number;
  length: number;
}

function Badge({ id, stacks, kind, left, length }: BadgeProps) {
  const [hovered, hover] = useHover();
  const picture = PICTURES[id] ?? icons[FROM[id] ?? id];
  const glyph = GLYPHS[id] ?? (id.startsWith('sigil.') ? (id.slice(6) as GlyphName) : 'mark');
  return (
    <div className={css.badge} data-kind={kind} style={percent(length ? left / length : 1)} {...hover}>
      {picture ? <img src={picture} alt="" draggable={false} /> : <Glyph name={glyph} size={19} />}
      {stacks > 1 && <b>{stacks}</b>}
      {hovered && (
        <Tip
          about={describeEffect(id, stacks)}
          facts={length ? [`${Math.ceil(left)} ${text.seconds}`] : []}
          align="left"
        />
      )}
    </div>
  );
}
