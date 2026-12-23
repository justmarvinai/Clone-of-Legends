import { atRank } from '../../sim/core/defs.ts';

const SHARES = new Set([
  'attackShare',
  'healthShare',
  'jumpShare',
  'jumpShareOnKill',
  'share',
  'slow',
  'growth',
]);

/** Fills `{name}` with the number of the current rank, so texts can never disagree with the rules. */
export function fillText(
  body: string,
  values: Record<string, readonly number[] | number>,
  rank: number,
): string {
  return body.replace(/\{(\w+)\}/g, (_, name: string) => {
    const entry = values[name];
    if (entry === undefined) throw new Error(`Text names an unknown value: ${name}`);
    const value = typeof entry === 'number' ? entry : atRank(entry, rank);
    return SHARES.has(name) ? `${Math.round(value * 100)}%` : String(Math.round(value * 100) / 100);
  });
}
