/**
 * When a new version goes live, the files of the old one are gone. A page that was open all the time then fails to
 * load the game. It notices, loads itself again and goes on with what the player has chosen.
 */
import { champions, content } from '../../content/index.ts';
import type { Choice } from './launch.ts';

const RESUME = 'sunderlight.resume';
const RENEWED = 'sunderlight.renewed';
/** Milliseconds in which the page does not load itself twice, whatever happens. */
const ONCE_PER = 60_000;

/** Whether the start page belongs to another version than the script that is running. */
export const isOther = (startPage: string, script: string): boolean =>
  script !== '' && startPage.includes('<script') && !startPage.includes(script);

/** What was chosen before the page loaded itself again. Nothing, when this version does not know it any more. */
export function readResume(stored: string | null): Choice | null {
  if (!stored) return null;
  try {
    const choice = JSON.parse(stored) as Choice;
    const isKnown =
      content.maps.some(({ id }) => id === choice.map) && champions.some(({ id }) => id === choice.champion);
    return isKnown ? choice : null;
  } catch {
    return null;
  }
}

/** Reads it once. Whoever reloads the page later comes to the lobby as usual. */
export function takeResume(): Choice | null {
  const stored = sessionStorage.getItem(RESUME);
  sessionStorage.removeItem(RESUME);
  return readResume(stored);
}

/** Loads the page again and starts the same thing. */
export function startOver(choice: Choice): void {
  sessionStorage.setItem(RESUME, JSON.stringify(choice));
  window.location.reload();
}

/** Loads the page again if there is a newer version. Returns false when that is not the reason. */
export async function renew(choice: Choice): Promise<boolean> {
  const last = Number(sessionStorage.getItem(RENEWED) ?? 0);
  if (Date.now() - last < ONCE_PER) return false;
  const running = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  const startPage = await fetch('/', { cache: 'no-store' })
    .then((answer) => (answer.ok ? answer.text() : ''))
    .catch(() => '');
  if (!isOther(startPage, running?.getAttribute('src') ?? '')) return false;
  sessionStorage.setItem(RENEWED, String(Date.now()));
  startOver(choice);
  return true;
}
