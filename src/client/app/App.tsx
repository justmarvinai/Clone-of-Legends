import { useEffect, useRef, useState } from 'react';
import { champions } from '../../content/index.ts';
import { useHud } from '../game/hud.ts';
import type { Session, SessionOptions } from '../game/session.ts';
import { Hud } from '../ui/Hud.tsx';
import { KeyList, PauseMenu, PerfPanel, TestPanel, TrainingPanel } from '../ui/Panels.tsx';
import { portraits } from '../ui/pictures.ts';
import { text } from '../ui/text.ts';
import css from './App.module.css';
import { useSettings } from './settings.ts';

const START_LEVEL = 6;

type Choice = Pick<SessionOptions, 'map' | 'champion' | 'benchmark'>;

export function App() {
  const [choice, setChoice] = useState<Choice | null>(null);
  return choice ? <Match choice={choice} onLeave={() => setChoice(null)} /> : <Title onStart={setChoice} />;
}

function Title({ onStart }: { onStart: (choice: Choice) => void }) {
  const touchOnly = !window.matchMedia('(any-pointer: fine)').matches;
  const { champion, set } = useSettings();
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
          <>
            <fieldset className={css.roster}>
              <legend>{text.choose}</legend>
              {champions.map(({ id }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={champion === id}
                  onClick={() => set({ champion: id })}
                >
                  <img src={portraits[id]} alt="" width={88} height={88} />
                  <span>
                    <b>{text.champions[id].name}</b>
                    <i>{text.champions[id].role}</i>
                    {text.champions[id].line}
                  </span>
                </button>
              ))}
            </fieldset>
            <div className={css.actions}>
              <button
                type="button"
                className={css.enter}
                onClick={() => onStart({ map: 'sundial', champion })}
              >
                {text.enter}
              </button>
              <button
                type="button"
                className={css.second}
                onClick={() => onStart({ map: 'stress', champion: 'juno', benchmark: true })}
              >
                {text.benchmark}
              </button>
            </div>
          </>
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

function Match({ choice, onLeave }: { choice: Choice; onLeave: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [failure, setFailure] = useState('');
  const { ready, paused, loading } = useHud();
  const overlay = useSettings((state) => state.overlay);

  useEffect(() => {
    let running: Session | null = null;
    let cancelled = false;
    useHud.setState({ loading: 0, results: null });
    const start = async () => {
      // The damage numbers are drawn with the game font, so it has to be there first.
      const font = document.fonts.load('700 64px Grenze').catch(() => []);
      // The game itself loads on demand, so the title screen appears at once.
      const [{ Session }, { Picture }] = await Promise.all([
        import('../game/session.ts'),
        import('../render/picture.ts'),
        font,
      ]);
      if (cancelled || !canvas.current) return;
      const { quality } = useSettings.getState();
      const assets = await Picture.fetch(choice, (loaded) => useHud.setState({ loading: loaded }));
      if (cancelled || !canvas.current) return;
      try {
        const picture = new Picture(canvas.current, choice.map, assets, quality);
        const seed = Math.floor(Math.random() * 2 ** 31);
        running = new Session(canvas.current, picture, { ...choice, level: START_LEVEL, seed });
        setSession(running);
      } catch (error) {
        console.error(error);
        setFailure(text.noWebgl);
      }
    };
    start().catch((error) => {
      console.error(error);
      if (!cancelled) setFailure(text.loadFailed);
    });
    return () => {
      cancelled = true;
      running?.dispose();
    };
  }, [choice]);

  return (
    <div className={css.match}>
      <canvas ref={canvas} className={css.canvas} data-testid="game" />
      {failure && <div className={css.message}>{failure}</div>}
      {!ready && !failure && (
        <div className={css.message}>
          <span className={css.dialLoader} style={{ rotate: `${loading * 180 - 90}deg` }} />
          {text.loading}
        </div>
      )}
      {session && ready && choice.benchmark && <TestPanel onLeave={onLeave} />}
      {session && ready && !choice.benchmark && (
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
