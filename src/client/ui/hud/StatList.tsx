import { useShallow } from 'zustand/react/shallow';
import type { StatName } from '../../../sim/core/defs.ts';
import { useMatch } from '../../game/match.ts';
import { statValue } from '../describe.ts';
import { useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './StatList.module.css';

const SHOWN: readonly StatName[] = [
  'attack',
  'power',
  'armor',
  'resist',
  'attackSpeed',
  'crit',
  'haste',
  'moveSpeed',
];
const MORE: readonly StatName[] = [
  'healthRegen',
  'manaRegen',
  'pierce',
  'piercePercent',
  'magicPierce',
  'magicPiercePercent',
  'lifesteal',
  'healPower',
  'tenacity',
  'range',
];

/** The eight stats that matter most. The rest appears under the mouse. */
export function StatList() {
  const values = useMatch(
    useShallow(({ view }) => [...SHOWN, ...MORE].map((name) => statValue(name, view!.own.stats[name]))),
  );
  const [hovered, hover] = useHover();
  return (
    <div className={css.stats} {...hover}>
      <dl>
        {SHOWN.map((name, i) => (
          <div key={name}>
            <dt>{text.stats[name]}</dt>
            <dd>{values[i]}</dd>
          </div>
        ))}
      </dl>
      {hovered && (
        <dl className={css.more}>
          {MORE.map((name, i) => (
            <div key={name}>
              <dt>
                {text.stats[name]}
                {name.endsWith('Percent') && ' %'}
              </dt>
              <dd>{values[SHOWN.length + i]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
