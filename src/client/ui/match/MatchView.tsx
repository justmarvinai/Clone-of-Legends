import { useSettings } from '../../app/settings.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { Allies } from '../minimap/Allies.tsx';
import { Minimap } from '../minimap/Minimap.tsx';
import { ShopPanel } from '../shop/ShopPanel.tsx';
import { Announcement } from './Announcement.tsx';
import { EndScreen } from './EndScreen.tsx';
import { Fallen } from './Fallen.tsx';
import { Feed } from './Feed.tsx';
import css from './MatchView.module.css';
import { PingWheel } from './PingWheel.tsx';
import { Scoreboard } from './Scoreboard.tsx';
import { SigilChoice } from './SigilChoice.tsx';
import { TopBar } from './TopBar.tsx';

interface MatchViewProps {
  session: Session;
  onLeave: () => void;
  onAgain: () => void;
}

/** Everything that only exists in a full match, around the ability bar. */
export function MatchView({ session, onLeave, onAgain }: MatchViewProps) {
  const [shopOpen, scoreOpen] = [useMatch((s) => s.shopOpen), useMatch((s) => s.scoreOpen)];
  const over = useMatch((state) => state.view!.winner >= 0);
  const side = useSettings((state) => state.minimapSide);
  return (
    <>
      <TopBar />
      <Announcement />
      <Feed />
      <div className={css.corner} data-side={side}>
        <Allies session={session} />
        <Minimap session={session} />
      </div>
      <SigilChoice session={session} />
      <Fallen />
      {shopOpen && !over && <ShopPanel session={session} />}
      {scoreOpen && !over && (
        <div className={css.center}>
          <Scoreboard />
        </div>
      )}
      <PingWheel />
      {over && <EndScreen onLeave={onLeave} onAgain={onAgain} />}
    </>
  );
}
