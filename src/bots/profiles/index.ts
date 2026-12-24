import { bastianProfile } from './bastian.ts';
import { brannochProfile } from './brannoch.ts';
import { dunmarrowProfile } from './dunmarrow.ts';
import { junoProfile } from './juno.ts';
import { kessrithProfile } from './kessrith.ts';
import { nimProfile } from './nim.ts';
import { okkoProfile } from './okko.ts';
import { oonaProfile } from './oona.ts';
import type { Profile } from './profile.ts';
import { vesperaProfile } from './vespera.ts';
import { ysoldeProfile } from './ysolde.ts';

export const profiles: readonly Profile[] = [
  junoProfile,
  brannochProfile,
  ysoldeProfile,
  kessrithProfile,
  vesperaProfile,
  oonaProfile,
  dunmarrowProfile,
  nimProfile,
  okkoProfile,
  bastianProfile,
];

export function profileOf(champion: string): Profile {
  const profile = profiles.find((candidate) => candidate.champion === champion);
  if (!profile) throw new Error(`No bot profile for ${champion}`);
  return profile;
}
