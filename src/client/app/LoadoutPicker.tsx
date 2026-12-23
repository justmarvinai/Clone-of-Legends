import { useState } from 'react';
import { content } from '../../content/index.ts';
import type { Role } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';
import { talismanOf } from '../game/kit.ts';
import { type Description, describeAbility, describeOath } from '../ui/describe.ts';
import { icons, oathPictures } from '../ui/pictures.ts';
import { About } from '../ui/Tip.tsx';
import { text } from '../ui/text.ts';
import css from './LoadoutPicker.module.css';
import { type Pair, place } from './pairs.ts';

const t = text.lobby;
const TALISMANS = content.talismans.map(({ id }) => id.slice('talisman.'.length));
const MAJOR = content.oaths.filter(({ rank }) => rank === 'major').map(({ id }) => id);
const MINOR = content.oaths.filter(({ rank }) => rank === 'minor').map(({ id }) => id);

interface Thing {
  about: Description;
  picture: string | undefined;
}

const talisman = (id: string): Thing => ({
  about: describeAbility(talismanOf(id)!, 1),
  picture: icons[`talisman.${id}`],
});
const oath = (id: string): Thing => ({ about: describeOath(id), picture: oathPictures[id] });

interface PickerProps {
  role: Role;
  loadout: Loadout;
  /** The player has changed the suggestion. */
  own: boolean;
  onChange: (loadout: Loadout | null) => void;
}

/** Two Talismans, one great and two small Oaths, with an explanation of whatever the mouse is on. */
export function LoadoutPicker({ role, loadout: { talismans, oaths }, own, onChange }: PickerProps) {
  const [shown, setShown] = useState<Thing>(() => talisman(talismans[0]));
  const [major, first, second] = oaths;
  const missesBrand = role === 'wild' && !talismans.includes('brand');
  return (
    <section className={css.picker}>
      <header>
        <h2>{t.talismans}</h2>
        <button type="button" disabled={!own} onClick={() => onChange(null)}>
          {t.preset}
        </button>
      </header>
      <PairPicker
        options={TALISMANS}
        pair={[talismans[0], talismans[1]]}
        labels={['D', 'F']}
        read={talisman}
        onShow={setShown}
        onChange={(pair) => onChange({ talismans: [...pair], oaths })}
      />
      <h2>{t.major}</h2>
      <div className={css.options}>
        {MAJOR.map((id) => (
          <Option
            key={id}
            thing={oath(id)}
            chosen={id === major}
            onShow={setShown}
            onPick={() => onChange({ talismans, oaths: [id, first, second] })}
          />
        ))}
      </div>
      <h2>{t.minor}</h2>
      <PairPicker
        options={MINOR}
        pair={[first, second]}
        read={oath}
        onShow={setShown}
        onChange={(pair) => onChange({ talismans, oaths: [major, ...pair] })}
      />
      <div className={css.detail}>
        <img src={shown.picture} alt="" />
        <div>
          <h3>{shown.about.name}</h3>
          <About about={shown.about} />
        </div>
      </div>
      {missesBrand && (
        <p className={css.warning} role="alert">
          {t.needsBrand}
        </p>
      )}
    </section>
  );
}

interface PairPickerProps {
  options: readonly string[];
  pair: Pair;
  labels?: readonly [string, string];
  read: (id: string) => Thing;
  onShow: (thing: Thing) => void;
  onChange: (pair: Pair) => void;
}

/** Two places. One of them is active: the next pick goes there, then it is the turn of the other one. */
function PairPicker({ options, pair, labels, read, onShow, onChange }: PairPickerProps) {
  const [active, setActive] = useState<0 | 1>(0);
  return (
    <div className={css.pair} data-wide={options.length < 10 || undefined}>
      <div className={css.sockets}>
        {([0, 1] as const).map((index) => {
          const thing = read(pair[index]);
          return (
            <button
              key={index}
              type="button"
              aria-pressed={active === index}
              aria-label={`${t.change}: ${thing.about.name}`}
              onPointerEnter={() => onShow(thing)}
              onClick={() => setActive(index)}
            >
              <img src={thing.picture} alt="" />
              {labels && <kbd>{labels[index]}</kbd>}
            </button>
          );
        })}
      </div>
      <div className={css.options}>
        {options.map((id) => (
          <Option
            key={id}
            thing={read(id)}
            chosen={pair.includes(id)}
            onShow={onShow}
            onPick={() => {
              onChange(place(pair, active, id));
              setActive(active === 0 ? 1 : 0);
            }}
          />
        ))}
      </div>
    </div>
  );
}

interface OptionProps {
  thing: Thing;
  chosen: boolean;
  onShow: (thing: Thing) => void;
  onPick: () => void;
}

function Option({ thing, chosen, onShow, onPick }: OptionProps) {
  return (
    <button
      type="button"
      className={css.option}
      aria-pressed={chosen}
      aria-label={thing.about.name}
      onPointerEnter={() => onShow(thing)}
      onFocus={() => onShow(thing)}
      onClick={onPick}
    >
      <img src={thing.picture} alt="" />
    </button>
  );
}
