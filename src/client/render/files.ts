import { champions, content, rivalOf } from '../../content/index.ts';
import type { MapDef } from '../../sim/core/mapdef.ts';
import { PIECE_ASSETS } from './effects/pieces.ts';
import { STAND_ASSETS } from './effects/stands.ts';
import { assetOf, unitFiles } from './units/views.ts';
import { worldFiles } from './world/world.ts';

const defOf = (id: string) => content.units.find((def) => def.id === id)!;

/** Units that come in great numbers and share one draw call per kind. */
export function crowdsOf({ waves, match }: MapDef): Set<string> {
  const packs = Object.values(match?.rules.camps ?? {}).filter(({ units }) => units.length > 1);
  const ids = [
    ...(waves?.units ?? []).flat(),
    ...(waves?.siege?.units ?? []),
    ...(waves?.elite ?? []),
    ...packs.flatMap(({ units }) => units.map(({ def }) => def)),
  ];
  return new Set(ids.map((id) => assetOf(defOf(id))));
}

/** Whose thing this is: names of champions come first in the names of whatever they bring along. */
const ownerOf = (name: string) => champions.find(({ id }) => id === name.split('.')[0])?.id;

/** The models a match on this map can show when exactly these champions play. */
export function filesOf(map: MapDef, players: readonly string[]): Set<string> {
  const rival = map.rival ? [rivalOf(players[0])] : [];
  // The performance test brings its own champions along.
  const placed = map.spawns.map(({ def }) => def);
  const present = new Set([...players, ...rival, ...placed].map((id) => ownerOf(id)));
  const comes = (name: string) => {
    const owner = ownerOf(name);
    return owner === undefined || present.has(owner);
  };
  const units = map.match
    ? content.units.filter(({ id, kind }) => kind !== 'training' && !id.endsWith('.rival') && comes(id))
    : [
        ...content.units.filter(({ id }) => ownerOf(id) !== undefined && comes(id)),
        ...map.spawns.map(({ def }) => defOf(def)),
      ];
  const things = [...STAND_ASSETS, ...PIECE_ASSETS].filter(({ visual }) => comes(visual));
  return new Set([
    ...worldFiles(map),
    ...things.map(({ asset }) => asset),
    ...units.flatMap((def) => unitFiles(def)),
    ...crowdsOf(map),
  ]);
}
