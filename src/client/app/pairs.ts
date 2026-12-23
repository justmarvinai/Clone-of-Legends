/** Two different things in two places, for example the Talismans on D and F. */
export type Pair = readonly [string, string];

/** Puts something into one of the two places. If it is already in the other one, they change places. */
export function place(pair: Pair, index: 0 | 1, id: string): Pair {
  const other = index === 0 ? 1 : 0;
  const next: [string, string] = [...pair];
  if (pair[other] === id) next[other] = pair[index];
  next[index] = id;
  return next;
}
