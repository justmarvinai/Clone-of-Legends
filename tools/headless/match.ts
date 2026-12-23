/**
 * Plays whole matches between bots at full speed and prints what happened.
 *   pnpm match --seed 1 --count 1 --log
 */
import { parseArgs } from 'node:util';
import { playMatch } from './play.ts';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    count: { type: 'string', default: '1' },
    minutes: { type: 'string', default: '45' },
    log: { type: 'boolean', default: false },
  },
});

let failed = 0;
for (let i = 0; i < Number(values.count); i++) {
  const seed = Number(values.seed) + i;
  const result = playMatch(seed, Number(values.minutes), values.log);
  console.log(result.summary);
  if (values.log) for (const line of result.table) console.log(line);
  for (const problem of result.problems) console.log(`PROBLEM seed ${seed}: ${problem}`);
  if (result.problems.length > 0) failed++;
}
if (failed > 0) process.exit(1);
