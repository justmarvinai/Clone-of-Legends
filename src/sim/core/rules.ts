/** Numbers of a match. The values are in `src/content/match/rules.ts`. All times in seconds. */

export interface MatchRules {
  startGold: number;
  income: { from: number; perSecond: number };
  experience: {
    /** Needed for level 2, and how much more for each further level. */
    first: number;
    step: number;
    /** Champions this close to a fallen enemy learn from it. */
    range: number;
    /** Share of each of two, three, four, five champions who learn together. */
    shares: readonly number[];
    /** Takedown: base and per level of the victim. */
    takedown: { base: number; perLevel: number };
    /** Extra share per level behind the average, beyond the first. */
    catchUp: number;
  };
  bounty: {
    base: number;
    min: number;
    max: number;
    /** Added per takedown in a row without dying, from the second one on. */
    perStreak: number;
    /** Taken off per death in a row without a takedown. */
    perDeath: number;
    first: number;
    /** Shared between all helpers, as a share of the bounty. */
    assists: number;
    /** Hits and help count this long. */
    memory: number;
  };
  death: { base: number; perLevel: number; lateFrom: number; lateTo: number; lateShare: number; cap: number };
  hearth: {
    radius: number;
    healShare: number;
    manaShare: number;
    enemyDamage: number;
    shopRadius: number;
    /** Effect for whoever sets out from home, and how long it lasts on the way. */
    wind: { effect: string; duration: number };
  };
  shop: { sellShare: number };
  daylight: { calm: number; speed: number; regenShare: number };
  surrenderFrom: number;
  structures: {
    /** Health shares at which a tower cracks, and gold for each attacker nearby. */
    cracks: readonly number[];
    crackGold: number;
    localRange: number;
    towerGold: { local: number; team: number };
    beaconGold: number;
    /** Beacons that fall later than this stay dark. */
    relightUntil: number;
    towerXp: number;
  };
  camps: Readonly<Record<string, CampDef>>;
  campsFrom: number;
  leash: number;
  siegeback: {
    unit: string;
    ally: readonly [string, string];
    first: number;
    respawn: number;
    gold: number;
  };
  colossus: {
    unit: string;
    first: number;
    every: number;
    rest: number;
    gold: number;
    xp: number;
    sigils: readonly string[];
    maxSigils: number;
    choiceTime: number;
    /** Level of the monster: one more each so many seconds. */
    levelEvery: number;
  };
  eclipse: {
    unit: string;
    first: number;
    every: number;
    announce: number;
    duration: number;
    gold: number;
    xp: number;
  };
  lantern: {
    charges: number;
    recharge: number;
    range: number;
    duration: number;
    limit: number;
    gold: number;
  };
  watchpost: { radius: number; time: number; duration: number; sight: number };
}

export interface CampDef {
  /** Unit ids with their place relative to the camp, looking along +x. */
  units: readonly { def: string; x: number; y: number }[];
  respawn: number;
  /** Effect for whoever finishes the camp off, and how long it lasts. */
  buff?: { effect: string; duration: number };
}
