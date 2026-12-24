/**
 * Pictures of places on the map, one file per place.
 *
 *   node tools/look/shoot.ts --time 300 --out /tmp/map -- 0,0 -60,60,36 "+30 0,0"
 *
 * A place is x,y with an optional camera distance. `+30` in front lets the match run on for 30 seconds first,
 * `fx item.umbrella 0.3` in front shows an effect at that age. `hero` instead of a place follows the champion
 * of the player, `fight` looks for the largest crowd of champions.
 */
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type {} from './look.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: '/tmp/look' },
    time: { type: 'string', default: '0.1' },
    seed: { type: 'string', default: '1' },
    map: { type: 'string', default: 'meridian' },
    champion: { type: 'string', default: 'juno' },
    team: { type: 'string', default: '0' },
    quality: { type: 'string', default: 'high' },
    /** Shows the whole map as if the team saw all of it. */
    reveal: { type: 'boolean', default: false },
    /** Place where the player stands, as x,y. */
    stand: { type: 'string' },
    size: { type: 'string', default: '1280x720' },
  },
});

const server = await createServer({ root: new URL('../..', import.meta.url).pathname, logLevel: 'error' });
await server.listen(0);
const browser = await chromium.launch();
try {
  const [width, height] = values.size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  const broken = new Promise<never>((_, reject) => page.on('pageerror', reject));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text());
  });
  const { map, time, seed, champion, team, quality } = values;
  const query = new URLSearchParams({ map, time, seed, champion, team, quality });
  if (values.stand) query.set('stand', values.stand);
  if (values.reveal) query.set('reveal', '');
  await page.goto(`${server.resolvedUrls!.local[0]}tools/look/?${query}`);
  await Promise.race([page.waitForFunction(() => 'look' in window, null, { timeout: 60_000 }), broken]);
  const { load, build } = await page.evaluate(() => window.look.times);
  console.log(`files ${load.toFixed(0)} ms, world ${build.toFixed(0)} ms`);
  for (const [i, order] of positionals.entries()) {
    const [report, picture] = await page.evaluate(
      (words) => [window.look.visit(words), document.querySelector('canvas')!.toDataURL('image/png')],
      order,
    );
    const file = `${values.out}_${i}.png`;
    await writeFile(file, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(`${file}: ${report}`);
  }
} finally {
  await browser.close();
  await server.close();
}
