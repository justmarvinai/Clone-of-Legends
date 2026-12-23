import { atRank } from '../../sim/core/defs.ts';

type Values = Readonly<Record<string, readonly number[] | number>>;

/**
 * Fills `{name}` with the number of the current rank, so texts can never disagree with the rules.
 * `{name%}` shows a share as percent, `{name!}` shows how much is missing to the whole: 0.7 becomes 30%.
 */
export function fillText(body: string, values: Values, rank = 1): string {
  return body.replace(/\{(\w+)([%!]?)\}/g, (_, name: string, form: string) => {
    const entry = values[name];
    if (entry === undefined) throw new Error(`Text names an unknown value: ${name}`);
    const value = typeof entry === 'number' ? entry : atRank(entry, rank);
    if (form === '%') return `${Math.round(value * 100)}%`;
    if (form === '!') return `${Math.round((1 - value) * 100)}%`;
    return String(Math.round(value * 100) / 100);
  });
}
