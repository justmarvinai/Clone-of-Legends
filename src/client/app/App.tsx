import { useEffect, useRef, useState } from 'react';
import { useHud } from '../game/hud.ts';
import type { Session } from '../game/session.ts';
import { Hud } from '../ui/Hud.tsx';
import { KeyList, PauseMenu, PerfPanel, TrainingPanel } from '../ui/Panels.tsx';
import { text } from '../ui/text.ts';
import css from './App.module.css';
import { useSettings } from './settings.ts';

const START_LEVEL = 6;

export function App() {
  const [playing, setPlaying] = useState(false);
  return playing ? <Yard onLeave={() => setPlaying(false)} /> : <Title onEnter={() => setPlaying(true)} />;
}

function Title({ onEnter }: { onEnter: () => void }) {
  const touchOnly = !window.matchMedia('(any-pointer: fine)').matches;
  return (
    <main className={css.title}>
      <div className={css.sky} aria-hidden="true">
        <span className={css.sun} />
        <span className={css.needle} />
      </div>
      <div className={css.card}>
        <h1>{text.title}</h1>
        <p className={css.tagline}>{text.tagline}</p>
        {touchOnly ? (
          <p>{text.desktopOnly}</p>
        ) : (
          <button type="button" className={css.enter} onClick={onEnter}>
            {text.enter}
          </button>
        )}
        <p className={css.note}>{text.milestone}</p>
      </div>
      <aside className={css.controls}>
        <h2>{text.keys.title}</h2>
        <KeyList />
      </aside>
    </main>
  );
}

function Yard({ onLeave }: { onLeave: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  const { ready, paused } = useHud();
  const overlay = useSettings((state) => state.overlay);

  useEffect(() => {
    let running: Session | null = null;
    let cancelled = false;
    // The damage numbers are drawn with the game font, so it has to be there first.
    const font = document.fonts.load('700 64px Grenze').catch(() => []);
    // The game itself loads on demand, so the title screen appears at once.
    Promise.all([import('../game/session.ts'), font]).then(([game]) => {
      if (cancelled || !canvas.current) return;
      try {
        const seed = Math.floor(Math.random() * 2 ** 31);
        running = new game.Session(canvas.current, {
          map: 'yard',
          champion: 'juno',
          level: START_LEVEL,
          seed,
        });
        setSession(running);
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    });
    return () => {
      cancelled = true;
      running?.dispose();
    };
  }, []);

  return (
    <div className={css.yard}>
      <canvas ref={canvas} className={css.canvas} data-testid="game" />
      {failed && <div className={css.message}>{text.noWebgl}</div>}
      {!ready && !failed && <div className={css.message}>{text.loading}</div>}
      {session && ready && (
        <>
          <Hud />
          <TrainingPanel session={session} startLevel={START_LEVEL} />
          {overlay && <PerfPanel session={session} />}
          {paused && <PauseMenu session={session} onLeave={onLeave} />}
        </>
      )}
    </div>
  );
}
