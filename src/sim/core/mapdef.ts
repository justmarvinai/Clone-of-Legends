/** Shape of a battlefield. */
import type { TeamId } from './constants.ts';
import type { Loadout } from './items.ts';
import type { MatchRules } from './rules.ts';

export interface Obstacle {
  points: readonly number[];
  height: number;
  style: 'wall' | 'rock' | 'hut';
}

export interface MapSpawn {
  def: string;
  team: TeamId;
  x: number;
  y: number;
  facing?: number;
  /** Second patrol point for units that walk back and forth. */
  patrol?: readonly [number, number];
  /** Index of the lane a structure guards. */
  lane?: number;
  /** Place in the order in which structures can fall, see `TIER`. */
  tier?: number;
  loadout?: Loadout;
}

/** Order in which the structures of a lane fall. Core towers and the Daywell belong to no lane. */
export const TIER = { outer: 0, inner: 1, gate: 2, beacon: 3, core: 4, daywell: 5 } as const;

/** A strip of open land. With a single point it is a round clearing. Everything outside of all strips is rock. */
export interface Carve {
  points: readonly number[];
  width: number;
}

/** Tall grass that hides whoever stands in it. Same shape as a strip of land. */
export interface BrushPatch {
  points: readonly number[];
  width: number;
}

/** A step in the land. Units drop down from `from` to `to`, never back. */
export interface Ledge {
  from: readonly [number, number];
  to: readonly [number, number];
}

export interface CampSpot {
  /** Id in the camp table of the rules. */
  camp: string;
  x: number;
  y: number;
  /** Where the monsters look while they rest. */
  facing: number;
  side: 0 | 1;
}

/** Everything a full match needs beyond a lane with minions. */
export interface MatchDef {
  rules: MatchRules;
  /** Spawn platform, healing and shop, per team. */
  hearths: readonly [{ x: number; y: number }, { x: number; y: number }];
  camps: readonly CampSpot[];
  /** The two hollows of the Seam: north and south. */
  hollows: readonly [{ x: number; y: number }, { x: number; y: number }];
  /** Way of the Colossus from the first hollow to the second. */
  patrol: readonly number[];
  watchposts: readonly { x: number; y: number }[];
}

export interface MapDef {
  id: string;
  width: number;
  height: number;
  obstacles: readonly Obstacle[];
  start: { x: number; y: number };
  spawns: readonly MapSpawn[];
  /** Where the sparring partner of the player starts. */
  rival?: { x: number; y: number };
  /** Lanes from the dawn side to the dusk side as x0, y0, x1, y1, … Dusk walks them backwards. */
  lanes?: readonly (readonly number[])[];
  waves?: WaveDef;
  /** Seconds that have already passed when the player joins. */
  lead?: number;
  /** Enemies are only visible near the own team. */
  fog?: boolean;
  /** Open land. Without it the whole rectangle is open. */
  carve?: readonly Carve[];
  brush?: readonly BrushPatch[];
  ledges?: readonly Ledge[];
  match?: MatchDef;
  /** Pieces of scenery. Solid ones also appear in `obstacles`. Only the client reads them. */
  scenery?: readonly Scenery[];
  /** Winding dry riverbed, as a line of points. */
  seam?: readonly number[];
  /** Ankle-deep water. Only to look at. */
  water?: readonly Carve[];
}

export interface WaveDef {
  /** Seconds until the first wave, and between waves. */
  first: number;
  every: number;
  /** Unit ids per team, in walking order. */
  units: readonly [readonly string[], readonly string[]];
  /** No new wave while a team still has this many in the lane. */
  limit: number;
  /** Siege units per team, and in which waves they come: from a time on, every nth wave brings some. */
  siege?: {
    units: readonly [string, string];
    plan: readonly { from: number; nth: number; count: number }[];
  };
  /** Comes instead of the siege unit while the enemy Beacon of the lane is dark. */
  elite?: readonly [string, string];
  /** Minions gain a level every so many seconds. */
  levelEvery?: number;
}

export interface Scenery {
  piece: string;
  x: number;
  y: number;
  /** Radians, counter-clockwise. */
  turn: number;
  scale: number;
  /** Height of its foot. Without it the piece stands on the land. */
  height?: number;
}
