import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { fillText } from './fillText.ts';
import { text } from './text.ts';

describe('ability texts', () => {
  const champions = content.units.filter(({ kind }) => kind === 'champion');

  it('exist for every champion ability and only use real values', () => {
    for (const champion of champions) {
      const passive = text.passives[champion.passive!.id];
      expect(fillText(passive.body, champion.passive!.values, 1)).not.toMatch(/[{}]|NaN|undefined/);
      for (const ability of Object.values(champion.abilities)) {
        const entry = text.abilities[ability.id];
        expect(entry, ability.id).toBeDefined();
        const filled = fillText(entry.body, ability.values, 1);
        expect(filled).not.toMatch(/[{}]|NaN|undefined/);
      }
    }
  });

  it('shows shares as percent and picks the rank', () => {
    expect(fillText('{damage} and {slow}', { damage: [10, 20], slow: [0.35] }, 2)).toBe('20 and 35%');
  });
});
