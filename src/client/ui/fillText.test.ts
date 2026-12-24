import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { itemEffects } from '../../content/items/index.ts';
import { rules } from '../../content/match/rules.ts';
import type { Description } from './describe.ts';
import { describeAbility, describeEffect, describeItem, describeOath, describeSigil } from './describe.ts';
import { fillText } from './fillText.ts';
import { text } from './text.ts';

function expectReadable({ name, body, use = '', lines = [] }: Description): void {
  expect(name).not.toBe('');
  expect([name, body, use, ...lines].join(' ')).not.toMatch(/[{}]|NaN|undefined/);
}

describe('texts', () => {
  const champions = content.units.filter(({ kind, decoy }) => kind === 'champion' && !decoy);

  it('exist for every champion ability and only use real values', () => {
    for (const champion of champions) {
      const passive = text.passives[champion.passive!.id];
      expectReadable({ name: passive.name, body: fillText(passive.body, champion.passive!.values) });
      for (const ability of Object.values(champion.abilities)) expectReadable(describeAbility(ability, 1));
    }
  });

  it('exist for everything a match hands out', () => {
    for (const item of content.items) expectReadable(describeItem(item));
    for (const talisman of content.talismans) expectReadable(describeAbility(talisman, 1));
    for (const { def } of content.common) expectReadable(describeAbility(def, 1));
    for (const { id } of content.oaths) expectReadable(describeOath(id));
    for (const id of rules.colossus.sigils) expectReadable(describeSigil(id, 2));
    for (const { id, badge } of [...content.effects, ...itemEffects]) {
      if (badge) expect(describeEffect(id, 2).body, id).not.toBe('');
    }
    for (const camp of Object.keys(rules.camps)) expect(text.camps[camp]).toBeDefined();
  });

  it('exist for every badge a champion hands out', () => {
    const folder = 'src/content/champions';
    const files = readdirSync(folder, { recursive: true, encoding: 'utf8' });
    const badges = files
      .filter((file) => file.endsWith('.ts'))
      .flatMap((file) => [
        ...readFileSync(`${folder}/${file}`, 'utf8').matchAll(/id: ([\w.']+),\n\s*badge:/g),
      ])
      .map(([, id]) => (id === 'DOUBLE' ? 'nim.double' : id.slice(1, -1)));
    expect(badges.length).toBeGreaterThan(14);
    for (const id of badges) expect(describeEffect(id, 2).body, id).not.toBe('');
  });

  it('every item with an effect or a key says what it does', () => {
    for (const item of content.items) {
      const { body, use } = describeItem(item);
      if (item.effect) expect(body, item.id).not.toBe('');
      if (item.active) expect(use, item.id).toBeTruthy();
    }
  });

  it('shows shares as percent, what is missing to the whole, and picks the rank', () => {
    const values = { damage: [10, 20], slow: [0.35], taken: 0.7 };
    expect(fillText('{damage} and {slow%} and {taken!}', values, 2)).toBe('20 and 35% and 30%');
  });
});
