import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { describeSigil, secondsUntil } from '../describe.ts';
import { Glyph, type GlyphName } from '../glyphs.tsx';
import { percent, useKeyName } from '../hud/Dial.tsx';
import { About } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './SigilChoice.module.css';

const t = text.sigilChoice;
/** Seconds the team has, see `rules.colossus.choiceTime`. */
const LENGTH = 8;

/** After the Colossus fell: two Sigils, one of them for the whole team. */
export function SigilChoice({ session }: { session: Session }) {
  const choice = useMatch((state) => state.view!.choice);
  const time = useMatch((state) => state.view!.time);
  const team = useMatch((state) => state.team);
  const owned = useMatch((state) => state.view!.teams[team].sigils);
  const keys = [useKeyName('chooseFirst'), useKeyName('chooseSecond')];
  if (!choice) return null;
  return (
    <div className={css.choice} role="dialog" aria-label={t.title} data-own-clicks>
      <h2>{t.title}</h2>
      <div className={css.options}>
        {choice.options.map((id, i) => {
          const count = owned.filter((sigil) => sigil === id).length + 1;
          const about = describeSigil(id, count);
          return (
            <button key={id} type="button" onClick={() => session.order({ type: 'choose', sigil: id })}>
              <span className={css.sign}>
                <Glyph name={id as GlyphName} size={46} />
              </span>
              <b>{about.name}</b>
              <About about={about} />
              <kbd>{keys[i]}</kbd>
            </button>
          );
        })}
      </div>
      <span className={css.time} style={percent((choice.until - time) / LENGTH)} />
      <small>{t.left.replace('{time}', String(secondsUntil(choice.until, time)))}</small>
    </div>
  );
}
