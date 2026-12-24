import { useShallow } from 'zustand/react/shallow';
import { presetOf } from '../../../content/champions/presets.ts';
import { itemOf } from '../../game/kit.ts';
import { useMatch } from '../../game/match.ts';
import { missingParts, stepsOf } from '../../game/shop.ts';
import { text } from '../text.ts';
import { useMarket } from './market.ts';
import css from './Suggested.module.css';
import { Ware } from './Ware.tsx';

const t = text.shop;

/** What fits this champion in this role: how to begin, the next step with its parts, and the whole plan. */
export function Suggested() {
  const { bag } = useMarket();
  const [champion, role] = useMatch(
    useShallow(({ view }) => [view!.heroes[0].def, view!.heroes[0].role] as const),
  );
  const build = presetOf(champion).build(role);
  const steps = stepsOf(build, bag);
  const next = steps.find((step) => step.next)?.item;
  const parts = next ? missingParts(next, bag) : [];
  // Stays until everything for the beginning is in the bag, not only until the first purchase.
  const isStart = bag.filter((slot) => slot !== null).length < build.start.length;
  return (
    <div className={css.suggested}>
      {isStart && (
        <section>
          <h3>{t.start}</h3>
          <div className={css.row}>
            {build.start.map((id) => (
              <Ware key={id} item={itemOf(id)!} named />
            ))}
          </div>
        </section>
      )}
      {next && (
        <section>
          <h3>{t.now}</h3>
          <div className={css.next}>
            <Ware item={next} size="large" named />
            {parts.length > 0 && (
              <div className={css.row}>
                {parts.map((part) => (
                  <Ware key={part.id} item={part} named />
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      <section>
        <h3>{t.plan}</h3>
        <ol className={css.plan}>
          {steps.map(({ item, next: isNext }) => (
            <li key={item.id} data-next={isNext || undefined}>
              <Ware item={item} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
