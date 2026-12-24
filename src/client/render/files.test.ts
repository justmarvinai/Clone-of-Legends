import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { filesOf } from './files.ts';

const mapOf = (id: string) => content.maps.find((map) => map.id === id)!;

describe('models of a match', () => {
  it('loads only the champions that take part, with everything they bring along', () => {
    const files = filesOf(mapOf('meridian'), ['juno', 'dunmarrow']);
    expect(files).toContain('juno');
    expect(files).toContain('dunmarrow');
    expect(files).not.toContain('brannoch');
    expect(files).not.toContain('gate');
  });

  it('loads the champions that a map itself brings along', () => {
    const files = filesOf(mapOf('stress'), ['juno']);
    expect(files).toContain('brannoch');
    expect(files).toContain('gate');
    expect(files).not.toContain('dunmarrow');
  });
});
