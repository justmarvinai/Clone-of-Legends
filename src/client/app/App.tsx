import { useState } from 'react';
import { Game } from './Game.tsx';
import { Lobby } from './Lobby.tsx';
import { type Choice, readLaunch } from './launch.ts';
import { takeResume } from './renew.ts';

/** Lobby or match. The address can skip the lobby, see `launch.ts`. */
export function App() {
  const [choice, setChoice] = useState<Choice | null>(
    () => takeResume() ?? readLaunch(window.location.search),
  );
  const [round, setRound] = useState(0);
  if (!choice) return <Lobby onStart={setChoice} />;
  // A new number starts everything from the beginning, with a fresh canvas.
  return (
    <Game key={round} choice={choice} onLeave={() => setChoice(null)} onAgain={() => setRound(round + 1)} />
  );
}
