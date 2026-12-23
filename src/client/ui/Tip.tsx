import { type ReactNode, useState } from 'react';
import type { Description } from './describe.ts';
import css from './Tip.module.css';

/** Whether the mouse rests on something, and the handlers that find out. */
export function useHover(onChange?: (on: boolean) => void) {
  const [on, set] = useState(false);
  const change = (next: boolean) => {
    set(next);
    onChange?.(next);
  };
  return [on, { onPointerEnter: () => change(true), onPointerLeave: () => change(false) }] as const;
}

interface TipProps {
  about: Description;
  facts?: readonly string[];
  /** Which edge of the button it starts at. */
  align?: 'left' | 'center' | 'right';
  place?: 'above' | 'below';
  children?: ReactNode;
}

/** Explains the thing under the mouse. The parent needs `position: relative`. */
export function Tip({ about, facts = [], align = 'center', place = 'above', children }: TipProps) {
  return (
    <div className={css.tip} role="tooltip" data-align={align} data-place={place}>
      <strong>{about.name}</strong>
      {facts.length > 0 && <em>{facts.join(' · ')}</em>}
      <About about={about} />
      {children}
    </div>
  );
}

/** Stats and texts of an item, an ability or an Oath. */
export function About({ about: { body, lines = [], use } }: { about: Description }) {
  return (
    <>
      {lines.length > 0 && (
        <ul className={css.lines}>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {body && <p className={css.body}>{body}</p>}
      {use && <p className={css.use}>{use}</p>}
    </>
  );
}
