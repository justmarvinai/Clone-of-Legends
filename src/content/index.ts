import type { Content } from '../sim/core/defs.ts';
import { minions } from './armies/minions.ts';
import { towers } from './armies/towers.ts';
import { bastian } from './champions/bastian/index.ts';
import { brannoch } from './champions/brannoch/index.ts';
import { barrow, dunmarrow } from './champions/dunmarrow/index.ts';
import { juno } from './champions/juno/index.ts';
import { kessrith } from './champions/kessrith/index.ts';
import { decoy, nim } from './champions/nim/index.ts';
import { okko } from './champions/okko/index.ts';
import { lamp, oona } from './champions/oona/index.ts';
import { vespera } from './champions/vespera/index.ts';
import { ysolde } from './champions/ysolde/index.ts';
import { common } from './common/index.ts';
import { lanternUnits } from './common/lantern.ts';
import { items } from './items/index.ts';
import { meridian } from './map/meridian/index.ts';
import { stress, sundial } from './map/sundial.ts';
import { yard } from './map/yard.ts';
import { buffs } from './match/buffs.ts';
import { sigils } from './match/sigils.ts';
import { campMonsters } from './monsters/camps.ts';
import { giants } from './monsters/giants.ts';
import { oaths } from './oaths/index.ts';
import { talismans } from './talismans/index.ts';
import { rivals } from './training/rivals.ts';
import { trainingUnits } from './training/units.ts';

export const content: Content = {
  units: [
    juno,
    brannoch,
    ysolde,
    kessrith,
    vespera,
    oona,
    dunmarrow,
    nim,
    okko,
    bastian,
    lamp,
    barrow,
    decoy,
    ...rivals,
    ...minions,
    ...towers,
    ...trainingUnits,
    ...lanternUnits,
    ...campMonsters,
    ...giants,
  ],
  maps: [meridian, sundial, yard, stress],
  items,
  talismans,
  oaths,
  effects: [...buffs, ...sigils],
  common,
};

/** Champions the player can pick, in the order of the menu. */
export const champions = [juno, brannoch, ysolde, kessrith, vespera, oona, dunmarrow, nim, okko, bastian];

/** Who stands on the other side in the lane section: always the other champion. */
export function rivalOf(champion: string): string {
  return champion.startsWith('juno') ? 'brannoch.rival' : 'juno.rival';
}
