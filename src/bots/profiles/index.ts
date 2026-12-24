import { brannochProfile } from './brannoch.ts';
import { junoProfile } from './juno.ts';
import type { Profile } from './profile.ts';

export const profiles: readonly Profile[] = [junoProfile, brannochProfile];

export function profileOf(champion: string): Profile {
  const profile = profiles.find((candidate) => candidate.champion === champion);
  if (!profile) throw new Error(`No bot profile for ${champion}`);
  return profile;
}
