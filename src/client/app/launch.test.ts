import { describe, expect, it } from 'vitest';
import { champions } from '../../content/index.ts';
import { ROLES } from '../../sim/core/hero.ts';
import { isComplete, loadoutFor, readLaunch } from './launch.ts';
import { type Pair, place } from './pairs.ts';
import { interfaceScale } from './scale.ts';

describe('start from the address', () => {
  it('opens the lobby without a known word', () => {
    expect(readLaunch('')).toBeNull();
    expect(readLaunch('?champion=juno')).toBeNull();
  });

  it('starts a match with everything that is given, and fills up the rest', () => {
    const choice = readLaunch('?match&champion=brannoch&role=high&side=dusk&seed=7');
    expect(choice).toMatchObject({ map: 'meridian', champion: 'brannoch', seed: 7 });
    expect(choice?.seat).toMatchObject({ team: 1, role: 'high' });
    expect(isComplete(choice!.seat!)).toBe(true);
    expect(readLaunch('?match')?.seat).toMatchObject({ team: 0, role: 'low' });
  });

  it('replaces nonsense with sensible values', () => {
    const choice = readLaunch('?match&champion=nobody&role=king&talismans=blink,blink&oaths=x');
    expect(choice?.champion).toBe('juno');
    expect(isComplete(choice!.seat!)).toBe(true);
    const own = readLaunch('?match&talismans=unbind,waygate')?.seat;
    expect(own?.talismans).toEqual(['unbind', 'waygate']);
  });

  it('takes the difficulty, and Adept without a known one', () => {
    expect(readLaunch('?match')?.difficulty).toBe('adept');
    expect(readLaunch('?match&difficulty=master')?.difficulty).toBe('master');
    expect(readLaunch('?match&difficulty=godlike')?.difficulty).toBe('adept');
  });

  it('knows the yard and the performance test', () => {
    expect(readLaunch('?yard&champion=brannoch')).toEqual({ map: 'sundial', champion: 'brannoch' });
    expect(readLaunch('?test')?.benchmark).toBe(true);
  });
});

describe('Talismans and Oaths', () => {
  it('are complete in every suggestion', () => {
    for (const { id } of champions) {
      for (const role of ROLES) expect(isComplete(loadoutFor(id, role, {})), `${id} ${role}`).toBe(true);
    }
  });

  it('use the own choice only while it still exists', () => {
    const own = { talismans: ['unbind', 'waygate'], oaths: ['long_blade', 'tinker', 'unbowed'] };
    expect(loadoutFor('juno', 'mid', { 'juno.mid': own })).toEqual(own);
    expect(loadoutFor('juno', 'mid', { 'juno.mid': { ...own, talismans: ['gone', 'blink'] } })).toEqual(
      loadoutFor('juno', 'mid', {}),
    );
  });

  it('change places instead of appearing twice', () => {
    const pair: Pair = ['blink', 'brand'];
    expect(place(pair, 0, 'unbind')).toEqual(['unbind', 'brand']);
    expect(place(pair, 0, 'brand')).toEqual(['brand', 'blink']);
    expect(place(pair, 1, 'brand')).toEqual(pair);
  });
});

it('a match can begin in the middle', () => {
  expect(readLaunch('?match&seed=3&minute=12')).toMatchObject({ map: 'meridian', seed: 3, minute: 12 });
  expect(readLaunch('?match')).not.toHaveProperty('minute');
  expect(readLaunch('?match&at=-40,60')).toMatchObject({ at: [-40, 60] });
  expect(readLaunch('?match&at=here')).not.toHaveProperty('at');
});

it('the interface fits small and large windows', () => {
  expect(interfaceScale(1920, 1080, 1)).toBe(1);
  expect(interfaceScale(1366, 768, 1)).toBeCloseTo(0.78, 2);
  expect(interfaceScale(1920, 1080, 1.2)).toBeCloseTo(1.2);
  expect(interfaceScale(3840, 2160, 1)).toBe(1.5);
});
