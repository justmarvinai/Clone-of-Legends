import { presetOf } from '../../content/champions/presets.ts';
import { champions, content } from '../../content/index.ts';
import { ROLES, type Role } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';
import { type Level, levelOf, type Seat } from '../../worker/protocol.ts';

/** What to start. The seed is only given for repeatable tests. */
export interface Choice {
  map: string;
  champion: string;
  seat?: Seat;
  /** How well the bots play. */
  difficulty?: Level;
  seed?: number;
  /** Bots play up to this minute, then the player takes over. */
  minute?: number;
  /** Where the champion stands at the start, instead of the Hearth. */
  at?: readonly [x: number, y: number];
  /** Shows what the bots think. */
  minds?: boolean;
  benchmark?: boolean;
}

export const MATCH_MAP = 'meridian';
export const YARD_MAP = 'sundial';

/** Two different Talismans, one major and two different minor Oaths. */
export function isComplete({ talismans, oaths }: Loadout): boolean {
  const rankOf = (id: string) => content.oaths.find((oath) => oath.id === id)?.rank;
  return (
    talismans.length === 2 &&
    talismans[0] !== talismans[1] &&
    talismans.every((id) => content.talismans.some((def) => def.id === `talisman.${id}`)) &&
    oaths.length === 3 &&
    oaths[1] !== oaths[2] &&
    rankOf(oaths[0]) === 'major' &&
    rankOf(oaths[1]) === 'minor' &&
    rankOf(oaths[2]) === 'minor'
  );
}

/** What the player chose for this champion and role, or the suggestion. */
export function loadoutFor(champion: string, role: Role, own: Readonly<Record<string, Loadout>>): Loadout {
  const chosen = own[`${champion}.${role}`];
  return chosen && isComplete(chosen) ? chosen : presetOf(champion).loadout(role);
}

/**
 * Starts without the lobby, for tests and quick looks:
 * `?match&champion=juno&role=low&side=dusk&talismans=blink,stoneskin&oaths=long_blade,coin_purse,last_word&difficulty=master&seed=1&minute=12&at=-40,60&minds`,
 * `?yard&champion=brannoch` or `?test`. Everything but the first word can be left out.
 */
export function readLaunch(search: string): Choice | null {
  const query = new URLSearchParams(search);
  if (query.has('test')) return { map: 'stress', champion: 'juno', benchmark: true };
  const wanted = query.get('champion');
  const champion = champions.find(({ id }) => id === wanted)?.id ?? 'juno';
  const seed = query.has('seed') ? { seed: Number(query.get('seed')) } : {};
  if (query.has('yard')) return { map: YARD_MAP, champion, ...seed };
  if (!query.has('match')) return null;
  const role = ROLES.find((candidate) => candidate === query.get('role')) ?? presetOf(champion).roles[0];
  const preset = presetOf(champion).loadout(role);
  const list = (name: string) => query.get(name)?.split(',');
  const loadout = {
    talismans: list('talismans') ?? preset.talismans,
    oaths: list('oaths') ?? preset.oaths,
  };
  const seat: Seat = {
    team: query.get('side') === 'dusk' ? 1 : 0,
    role,
    ...(isComplete(loadout) ? loadout : preset),
  };
  const minute = query.has('minute') ? { minute: Number(query.get('minute')) } : {};
  const [x, y] = (query.get('at') ?? '').split(',').map(Number);
  const at = Number.isFinite(x) && Number.isFinite(y) ? { at: [x, y] as const } : {};
  const difficulty = levelOf(query.get('difficulty'));
  const minds = query.has('minds') ? { minds: true } : {};
  return { map: MATCH_MAP, champion, seat, difficulty, ...seed, ...minute, ...at, ...minds };
}
