import { useState } from 'react';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { clock } from '../describe.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';
import { Menu } from './Menu.tsx';

export function PauseMenu({ session, onLeave }: { session: Session; onLeave: () => void }) {
  const inMatch = useMatch((state) => state.view !== null);
  return (
    <Menu title={text.paused}>
      <button type="button" className={css.button} data-main onClick={() => session.pause(false)}>
        {inMatch ? text.match.resume : text.resume}
      </button>
      <button type="button" className={css.button} onClick={() => void toggleFullscreen()}>
        {text.fullscreen}
      </button>
      {inMatch && <GiveUp session={session} />}
      <button type="button" className={css.button} onClick={onLeave}>
        {inMatch ? text.match.leave : text.leave}
      </button>
    </Menu>
  );
}

/** Ends the match as a loss. Asks once more, because there is no way back. */
function GiveUp({ session }: { session: Session }) {
  const from = useMatch((state) => state.view?.surrenderFrom ?? 0);
  const time = useMatch((state) => state.view?.time ?? 0);
  const [sure, setSure] = useState(false);
  const open = time >= from;
  return (
    <button
      type="button"
      className={css.button}
      data-danger={sure || undefined}
      disabled={!open}
      onClick={() => {
        if (!sure) return setSure(true);
        session.pause(false);
        session.order({ type: 'surrender' });
      }}
    >
      {sure
        ? text.match.giveUpSure
        : open
          ? text.match.giveUp
          : text.match.giveUpFrom.replace('{time}', clock(from))}
    </button>
  );
}

/** In full screen the browser also hands over keys like Ctrl+W, which would close the page otherwise. */
export async function toggleFullscreen(): Promise<void> {
  const { keyboard } = navigator as Navigator & {
    keyboard?: { lock?: (keys: string[]) => Promise<void> };
  };
  if (document.fullscreenElement) return document.exitFullscreen();
  await document.documentElement.requestFullscreen();
  await keyboard?.lock?.(['KeyQ', 'KeyW', 'KeyE', 'KeyR']).catch(() => {});
}
