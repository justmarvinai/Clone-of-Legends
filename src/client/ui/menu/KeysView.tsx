import { useEffect, useState } from 'react';
import { useSettings } from '../../app/settings.ts';
import { type ActionName, actions, FIXED, keyName, keysOf, rebind } from '../../input/bindings.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';

const t = text.keys;
const CHANGEABLE = (Object.keys(actions) as ActionName[]).filter((name) => !FIXED.includes(name));

/** What every key does, in words. */
export function KeyList() {
  const own = useSettings((state) => state.keys);
  const fill = (line: string) =>
    line.replace(/\{(\w+)\}/g, (_, name: string) => keyName(keysOf(name as ActionName, own)[0]));
  return (
    <dl className={css.keys}>
      {t.rows.map(([key, meaning]) => (
        <div key={key}>
          <dt>{fill(key)}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Gives actions other keys: click one, then press the new key. */
export function KeyEditor() {
  const { keys: own, set } = useSettings();
  const [waiting, setWaiting] = useState<ActionName | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const abort = new AbortController();
    window.addEventListener(
      'keydown',
      (event) => {
        // The game must not hear this key, whatever it means there.
        event.preventDefault();
        event.stopImmediatePropagation();
        setWaiting(null);
        if (event.code !== 'Escape') set({ keys: rebind(own, waiting, event.code) });
      },
      { capture: true, signal: abort.signal },
    );
    return () => abort.abort();
  }, [waiting, own, set]);

  return (
    <>
      <div className={css.editor}>
        {CHANGEABLE.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={waiting === name}
            onClick={() => setWaiting(waiting === name ? null : name)}
          >
            <span>{t.names[name]}</span>
            <kbd data-own={own[name] !== undefined || undefined}>
              {waiting === name ? t.press : keyName(keysOf(name, own)[0])}
            </kbd>
          </button>
        ))}
      </div>
      <button
        type="button"
        className={css.button}
        disabled={Object.keys(own).length === 0}
        onClick={() => set({ keys: {} })}
      >
        {t.reset}
      </button>
    </>
  );
}
