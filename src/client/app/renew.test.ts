import { describe, expect, it } from 'vitest';
import { isOther, readResume } from './renew.ts';

const page = (name: string) =>
  `<head><script type="module" crossorigin src="/assets/${name}.js"></script></head>`;

describe('a page that was open during an update', () => {
  it('knows whether there is a newer version', () => {
    expect(isOther(page('index-new'), '/assets/index-old.js')).toBe(true);
    expect(isOther(page('index-old'), '/assets/index-old.js')).toBe(false);
  });

  it('does not mistake a lost connection for a new version', () => {
    expect(isOther('', '/assets/index-old.js')).toBe(false);
    expect(isOther('Service unavailable', '/assets/index-old.js')).toBe(false);
  });

  it('goes on with the same choice, if it still exists', () => {
    const choice = { map: 'meridian', champion: 'nim', difficulty: 'adept' };
    expect(readResume(JSON.stringify(choice))).toEqual(choice);
    expect(readResume(JSON.stringify({ ...choice, champion: 'nobody' }))).toBeNull();
    expect(readResume('{ broken')).toBeNull();
    expect(readResume(null)).toBeNull();
  });
});
