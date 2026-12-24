import { brannochProfile } from './brannoch.ts';
import { junoProfile } from './juno.ts';
import { kessrithProfile } from './kessrith.ts';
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
];

export function profileOf(champion: string): Profile {
  const profile = profiles.find((candidate) => candidate.champion === champion);
  if (!profile) throw new Error(`No bot profile for ${champion}`);
  return profile;
}
