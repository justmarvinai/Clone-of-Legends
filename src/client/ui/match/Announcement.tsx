import { useShallow } from 'zustand/react/shallow';
import { useMatch } from '../../game/match.ts';
import { current } from '../../game/news.ts';
import css from './Announcement.module.css';

const SECONDS = 3.2;

/** One line in the middle about the most important thing that just happened. */
export function Announcement() {
  const headline = useMatch(
    useShallow(({ feed, view, player, team }) => current(feed, view!, player, team, SECONDS)),
  );
  if (!headline) return null;
  return (
    <div
      key={headline.id}
      className={css.line}
      data-tone={headline.tone}
      data-weight={headline.weight}
      role="status"
      data-testid="announcement"
    >
      {headline.text}
    </div>
  );
}
