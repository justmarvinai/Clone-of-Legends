import { type RefObject, useEffect, useRef, useState } from 'react';
import { content } from '../../content/index.ts';
import { joinersOf } from '../../content/lineup.ts';
import { useHud } from '../game/hud.ts';
import { useMatch } from '../game/match.ts';
import type { Session } from '../game/session.ts';
import { Hud } from '../ui/hud/Hud.tsx';
import { MindsPanel } from '../ui/MindsPanel.tsx';
import { MatchView } from '../ui/match/MatchView.tsx';
import { PauseMenu } from '../ui/menu/PauseMenu.tsx';
import { landOf } from '../ui/minimap/land.ts';
import { PerfPanel } from '../ui/PerfPanel.tsx';
import panel from '../ui/panel.module.css';
import { text } from '../ui/text.ts';
import { TestPanel } from '../ui/yard/TestPanel.tsx';
import { TrainingPanel } from '../ui/yard/TrainingPanel.tsx';
import css from './Game.module.css';
import type { Choice } from './launch.ts';
import { renew, startOver } from './renew.ts';
import { useInterfaceScale } from './scale.ts';
import { useSettings } from './settings.ts';

/** Level in the training yard. */
const START_LEVEL = 6;

interface GameProps {
  choice: Choice;
  onLeave: () => void;
  onAgain: () => void;
}

/** One running match, training or test: the picture and everything on top of it. */
export function Game({ choice, onLeave, onAgain }: GameProps) {
  const stage = useRef<HTMLDivElement>(null);
  const { session, failure } = useSession(stage, choice);
  const { ready, loading } = useHud();
  const ui = useInterfaceScale();
  useLeaveGuard();
  return (
    <div className={css.game} style={{ '--ui': ui }}>
      <div ref={stage} className={css.stage} />
      {failure && (
        <div className={css.message} role="alert">
          {failure}
          <div className={css.ways}>
            <button type="button" className={panel.button} data-main onClick={() => startOver(choice)}>
              {text.tryAgain}
            </button>
            <button type="button" className={panel.button} onClick={onLeave}>
              {text.toLobby}
            </button>
          </div>
        </div>
      )}
      {!ready && !failure && (
        <div className={css.message}>
          <span className={css.dialLoader} style={{ rotate: `${loading * 180 - 90}deg` }} />
          {text.loading}
        </div>
      )}
      {session && ready && choice.benchmark && <TestPanel onLeave={onLeave} />}
      {session && ready && !choice.benchmark && (
        <Overlay session={session} onLeave={onLeave} onAgain={onAgain} />
      )}
    </div>
  );
}

function Overlay({
  session,
  onLeave,
  onAgain,
}: {
  session: Session;
  onLeave: () => void;
  onAgain: () => void;
}) {
  const inMatch = useMatch((state) => state.view !== null);
  const paused = useHud((state) => state.paused);
  const overlay = useSettings((state) => state.overlay);
  const hasMinds = useMatch((state) => state.minds !== null);
  return (
    // Buttons never take the keyboard away from the champion.
    // biome-ignore lint/a11y/noStaticElementInteractions: the element only holds the real buttons
    <div onMouseDown={(event) => !isField(event.target) && event.preventDefault()}>
      <Hud session={session} />
      {inMatch && <MatchView session={session} onLeave={onLeave} onAgain={onAgain} />}
      <div className={css.corner}>
        {!inMatch && <TrainingPanel session={session} startLevel={START_LEVEL} />}
        {hasMinds && <MindsPanel />}
        {overlay && <PerfPanel session={session} side={inMatch ? 'left' : 'right'} />}
      </div>
      {paused && <PauseMenu session={session} onLeave={onLeave} />}
    </div>
  );
}

const isField = (target: EventTarget) =>
  target instanceof HTMLInputElement || target instanceof HTMLSelectElement;

/**
 * Loads the game and starts it. Every new choice starts it from the beginning.
 * A canvas cannot be used again after its graphics have been thrown away, so every start brings its own.
 */
function useSession(stage: RefObject<HTMLDivElement | null>, choice: Choice) {
  const [session, setSession] = useState<Session | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let running: Session | null = null;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.className = css.canvas;
    canvas.dataset.testid = 'game';
    stage.current?.append(canvas);
    useHud.setState({ loading: 0, results: null });
    const start = async () => {
      // The damage numbers are drawn with the game font, so it has to be there first.
      const font = document.fonts.load('700 64px Grenze').catch(() => []);
      // The game itself loads on demand, so the lobby appears at once.
      const [{ Session }, { Picture }] = await Promise.all([
        import('../game/session.ts'),
        import('../render/picture.ts'),
        font,
      ]);
      if (cancelled) return;
      const { quality } = useSettings.getState();
      const map = content.maps.find(({ id }) => id === choice.map);
      if (map?.match) landOf(map);
      const seed = choice.seed ?? Math.floor(Math.random() * 2 ** 31);
      const assets = await Picture.fetch(choice.map, playersOf(choice, seed), (loaded) =>
        useHud.setState({ loading: loaded }),
      );
      if (cancelled) return;
      try {
        const picture = new Picture(canvas, choice.map, assets, quality);
        running = new Session(canvas, picture, { ...choice, level: START_LEVEL, seed });
        setSession(running);
      } catch (error) {
        console.error(error);
        setFailure(text.noWebgl);
      }
    };
    start().catch(async (error) => {
      console.error(error);
      if (cancelled || (await renew(choice)) || cancelled) return;
      setFailure(text.loadFailed);
    });
    return () => {
      cancelled = true;
      running?.dispose();
      canvas.remove();
      setSession(null);
    };
  }, [stage, choice]);
  return { session, failure };
}

/** Everybody who will take part, the player first. The worker seats the same people. */
function playersOf({ champion, seat }: Choice, seed: number): string[] {
  const joiners = seat ? joinersOf([{ ...seat, champion }], seed) : [];
  return [champion, ...joiners.map((place) => place.champion)];
}

/** Asks before a slip of the hand closes the page in the middle of a match. */
function useLeaveGuard(): void {
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      const { view } = useMatch.getState();
      if (view && view.winner < 0) event.preventDefault();
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, []);
}
