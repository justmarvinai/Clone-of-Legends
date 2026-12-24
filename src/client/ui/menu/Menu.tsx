import { type ReactNode, useEffect, useState } from 'react';
import { readLayout } from '../../input/bindings.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';
import { KeyEditor, KeyList } from './KeysView.tsx';
import { SettingsView } from './SettingsView.tsx';

const TABS = [
  ['settings', text.settings.title],
  ['keys', text.keys.title],
  ['editor', text.keys.change],
] as const;
type Tab = (typeof TABS)[number][0];

/** Settings and keys in a window. Used in the lobby and while a match is paused. */
export function Menu({
  title,
  start = 'settings',
  children,
}: {
  title: string;
  start?: Tab;
  children: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(start);
  useEffect(() => void readLayout(), []);
  return (
    <div className={css.veil} data-own-clicks>
      <div className={css.menu} role="dialog" aria-label={title}>
        <header>
          <h1>{title}</h1>
          <nav>
            {TABS.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
                {name}
              </button>
            ))}
          </nav>
        </header>
        <div className={css.page}>
          {tab === 'settings' && <SettingsView />}
          {tab === 'keys' && <KeyList />}
          {tab === 'editor' && <KeyEditor />}
        </div>
        <footer>{children}</footer>
      </div>
    </div>
  );
}
