import { content } from '../../content/index.ts';
import { itemEffects } from '../../content/items/index.ts';
import { rules } from '../../content/match/rules.ts';
import type { AbilityDef, StatMod, StatName } from '../../sim/core/defs.ts';
import type { EffectDef } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { fillText } from './fillText.ts';
import { text } from './text.ts';

export interface Description {
  name: string;
  body: string;
  /** Stats, one per line. */
  lines?: string[];
  /** What pressing its key does. */
  use?: string;
}

/** Stats that are shares from 0 to 1. */
const SHARES = new Set<StatName>([
  'crit',
  'lifesteal',
  'tenacity',
  'slowResist',
  'healPower',
  'piercePercent',
  'magicPiercePercent',
]);

const round = (value: number) => String(Math.round(value * 100) / 100);
const percent = (value: number) => `${Math.round(value * 100)}%`;

/** A stat the way the player reads it. */
export function statValue(name: StatName, value: number): string {
  if (SHARES.has(name)) return percent(value);
  if (name === 'attackSpeed' || name === 'moveSpeed') return value.toFixed(2);
  return name.endsWith('Regen') ? value.toFixed(1) : String(Math.round(value));
}

export function statLines({ flat = {}, percent: shares = {}, total = {} }: StatMod = {}): string[] {
  const entries = (part: StatMod['flat']) => Object.entries(part ?? {}) as [StatName, number][];
  return [
    ...entries(flat).map(([name, value]) => {
      const amount = SHARES.has(name) ? percent(value) : round(value);
      return `+${amount} ${text.stats[name]}`;
    }),
    ...[...entries(shares), ...entries(total)].map(
      ([name, value]) => `+${percent(value)} ${text.stats[name]}`,
    ),
  ];
}

const effectTable = new Map([...content.effects, ...itemEffects].map((def) => [def.id, def]));

/** All numbers of an effect, those of its stats included. Losses count as positive numbers. */
function numbersOf(def: EffectDef | undefined): Record<string, number> {
  const { flat, percent: shares, total } = def?.mod ?? {};
  const mods = Object.entries({ ...flat, ...shares, ...total }).map(([name, value]) => [
    name,
    Math.abs(value),
  ]);
  return { ...Object.fromEntries(mods), ...def?.values };
}

export function describeItem(item: ItemDef): Description {
  const { name, body, use, badge } = text.items[item.id];
  const extra = badge ? numbersOf(effectTable.get(badge)) : {};
  return {
    name,
    body: body ? fillText(body, { ...extra, ...item.effect?.values }) : '',
    lines: statLines(item.mod),
    use: use ? fillText(use, { ...extra, ...item.active?.values }) : undefined,
  };
}

/** Champion abilities, Talismans, items with a key, the Lantern and the way home. */
export function describeAbility(def: AbilityDef, rank: number): Description {
  if (def.id.startsWith('item.')) {
    const item = content.items.find(({ active }) => active?.id === def.id)!;
    return describeItem(item);
  }
  if (def.id === 'common.lantern') {
    const { name, body } = text.match.lantern;
    return { name, body: fillText(body, { limit: rules.lantern.limit }) };
  }
  if (def.id === 'common.recall') {
    const { name, body } = text.match.recall;
    return { name, body: fillText(body, { time: def.windup }) };
  }
  const { name, body } = text.abilities[def.id] ?? text.talismans[def.id];
  return { name, body: fillText(body, def.values, Math.max(1, rank)) };
}

export function describeOath(id: string): Description {
  const oath = content.oaths.find((candidate) => candidate.id === id)!;
  const { name, body } = text.oaths[id];
  return { name, body: fillText(body, numbersOf(oath.effect)) };
}

/** A badge above the ability bar. */
export function describeEffect(id: string, stacks: number): Description {
  const entry = text.effects[id];
  if (!entry) return { name: id, body: '' };
  const body = fillText(entry.body, numbersOf(effectTable.get(id)));
  const sigil = id.startsWith('sigil.') && stacks > 1 ? describeSigil(id.slice(6), 2).use : undefined;
  return { name: entry.name, body, use: sigil };
}

/** A Sigil as it would be after winning it for the `count`th time. */
export function describeSigil(id: string, count: number): Description {
  const def = effectTable.get(`sigil.${id}`)!;
  const { name, body } = text.effects[def.id];
  return {
    name,
    body: fillText(body, def.values),
    lines: statLines(def.mod),
    use: count > 1 ? fillText(text.evolved[id], def.values) : undefined,
  };
}

/** Minutes and seconds. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Whole seconds that are left until a moment, never less than zero. */
export const secondsUntil = (moment: number, now: number): number => Math.max(0, Math.ceil(moment - now));
