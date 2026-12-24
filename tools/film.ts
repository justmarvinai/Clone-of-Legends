/**
 * Films the game with a clock that only moves on command, so every moment of an effect can be looked at, no matter how
 * slow the machine draws. Writes one contact sheet.
 *
 *   pnpm film --champion brannoch --start=-3,0 --rival=0,0.5 --no-waves --out /tmp/gate.png \
 *     "at 540 230; run 400; key KeyQ; film 8 40"
 *   pnpm film --match "champion=juno&at=-40,60" "right 480 560; film 12 60"     films a match
 *
 * Steps, separated by semicolons:
 *   at x y        moves the mouse          key KeyQ      presses a key (codes as in KeyboardEvent.code)
 *   down, up K    holds and lets go        right x y     right click
 *   run ms        lets time pass           film n ms     takes n pictures, ms apart
 *   level n       n levels up              day v         daylight from 0 to 1
 *                 (both move the mouse to the panel, so `at` comes after them)
 *   page          picture of the whole page with the interface
 */
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  allowNegative: true,
  options: {
    out: { type: 'string', default: 'film.png' },
    champion: { type: 'string', default: 'juno' },
    quality: { type: 'string', default: 'high' },
    size: { type: 'string', default: '960x600' },
    /** Part of each picture to keep, as x,y,width,height. */
    crop: { type: 'string' },
    columns: { type: 'string', default: '4' },
    start: { type: 'string' },
    /** Place of the sparring partner, or `none`. */
    rival: { type: 'string' },
    waves: { type: 'boolean', default: true },
    /** Starts the performance scene instead of the lane. */
    crowd: { type: 'boolean', default: false },
    /** Films a full match with these parameters, see readLaunch in src/client/app/launch.ts. */
    match: { type: 'string' },
  },
});

/** Runs in the worker of the game, ahead of its own code. */
const WORKER_CLOCK = `{
  let now = 0;
  let waiting = [];
  const clock = new BroadcastChannel('clock');
  performance.now = () => now;
  self.setTimeout = (task, delay = 0) => waiting.push([now + delay, task]);
  clock.onmessage = ({ data }) => {
    now = data;
    for (let round = 0; round < 50; round++) {
      const due = waiting.filter(([at]) => at <= now);
      if (due.length === 0) break;
      waiting = waiting.filter(([at]) => at > now);
      for (const [, task] of due) task();
    }
    clock.postMessage('done');
  };
}`;

/** Runs in the page, ahead of the game. */
function pageClock(): void {
  let now = 0;
  let frames: FrameRequestCallback[] = [];
  const clock = new BroadcastChannel('clock');
  const later = window.setTimeout.bind(window);
  performance.now = () => now;
  window.requestAnimationFrame = (task) => frames.push(task);
  const advance = async (ms: number) => {
    for (let left = ms; left > 0; left -= 50) {
      now += Math.min(50, left);
      await new Promise<void>((resolve) => {
        // While the game still loads nobody answers.
        const giveUp = later(resolve, 60);
        clock.onmessage = () => {
          window.clearTimeout(giveUp);
          resolve();
        };
        clock.postMessage(now);
      });
      await new Promise((resolve) => later(resolve, 0));
    }
  };
  const paint = () => {
    const due = frames;
    frames = [];
    for (const task of due) task(now);
    return due.length > 0 ? document.querySelector('canvas')!.toDataURL() : '';
  };
  Object.assign(window, { film: { advance, paint, ready: () => frames.length > 0 } });
}

type Film = { advance(ms: number): Promise<void>; paint(): string; ready(): boolean };
type Filmed = Window & { film: Film };

async function perform(page: Page, script: string): Promise<string[]> {
  const pictures: string[] = [];
  const advance = (ms: number) =>
    page.evaluate((time) => (window as unknown as Filmed).film.advance(time), ms);
  const paint = () => page.evaluate(() => (window as unknown as Filmed).film.paint());
  for (const line of script.split(';')) {
    const [step, ...args] = line.trim().split(/\s+/);
    const [a, b] = args.map(Number);
    if (step === '') continue;
    else if (step === 'at') await page.mouse.move(a, b);
    else if (step === 'key') await page.keyboard.press(args[0]);
    else if (step === 'down') await page.keyboard.down(args[0]);
    else if (step === 'up') await page.keyboard.up(args[0]);
    else if (step === 'right') await page.mouse.click(a, b, { button: 'right' });
    else if (step === 'day') await page.getByLabel('Daylight').fill(args[0]);
    else if (step === 'level') {
      for (let i = 0; i < a; i++) {
        await page.getByRole('button', { name: '+' }).click();
        await advance(20);
        await paint();
      }
    } else if (step === 'run') {
      for (let left = a; left > 0; left -= 200) {
        await advance(Math.min(200, left));
        await paint();
      }
    } else if (step === 'film') {
      for (let i = 0; i < a; i++) {
        await advance(b);
        pictures.push(await paint());
      }
    } else if (step === 'page') {
      pictures.push(`data:image/png;base64,${(await page.screenshot()).toString('base64')}`);
    } else throw new Error(`Unknown step: ${step}`);
  }
  return pictures;
}

/** Puts all pictures onto one sheet. */
async function sheet(page: Page, pictures: string[]): Promise<Buffer> {
  const crop = values.crop?.split(',').map(Number) ?? null;
  const data = await page.evaluate(
    async ({ pictures, crop, columns }) => {
      const images = await Promise.all(
        pictures.map(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          return image;
        }),
      );
      const [x, y, width, height] = crop ?? [0, 0, images[0].width, images[0].height];
      const canvas = document.createElement('canvas');
      canvas.width = width * Math.min(columns, images.length);
      canvas.height = height * Math.ceil(images.length / columns);
      const pen = canvas.getContext('2d')!;
      images.forEach((image, i) => {
        const left = (i % columns) * width;
        pen.drawImage(image, x, y, width, height, left, Math.floor(i / columns) * height, width, height);
      });
      return canvas.toDataURL().split(',')[1];
    },
    { pictures, crop, columns: Number(values.columns) },
  );
  return Buffer.from(data, 'base64');
}

/** Changes places in the map file on its way to the browser. */
function arrange(code: string): string {
  const place = (text: string) => {
    const [x, y] = text.split(',').map(Number);
    return `{ x: ${x}, y: ${y} }`;
  };
  let map = code;
  if (values.start) map = map.replace(/start:\s*\{[^}]*\}/, `start: ${place(values.start)}`);
  if (values.rival) {
    const rival = values.rival === 'none' ? 'undefined' : place(values.rival);
    map = map.replace(/rival:\s*\{[^}]*\}/, `rival: ${rival}`);
  }
  if (!values.waves) map = map.replace(/first:\s*[\d.]+/, 'first: 1e9');
  return map;
}

const server = await createServer({ root: new URL('..', import.meta.url).pathname, logLevel: 'error' });
await server.listen(0);
const browser = await chromium.launch();
try {
  const [width, height] = values.size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (error) => console.error(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text());
  });
  const patch = (url: RegExp, change: (code: string) => string) =>
    page.context().route(url, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: change(await response.text()) });
    });
  await patch(/\/src\/worker\/main\.ts/, (code) => WORKER_CLOCK + code);
  await patch(/\/content\/map\/sundial\.ts/, arrange);
  await page.addInitScript(pageClock);
  const { champion, quality } = values;
  const state = { champion, quality, dynamicResolution: false, volume: 0, overlay: false };
  await page.addInitScript(
    (settings) => localStorage.setItem('sunderlight.settings', JSON.stringify(settings)),
    { state, version: 1 },
  );
  const match = values.match === undefined ? '' : `?match&${values.match}`;
  await page.goto(server.resolvedUrls!.local[0] + match);
  if (!match)
    await page.getByRole('button', { name: values.crowd ? 'Performance test' : 'Enter the lane' }).click();
  const ready = () =>
    page.evaluate(async () => {
      const { film } = window as unknown as Filmed;
      await film.advance(17);
      return film.ready();
    });
  while (!(await ready())) await page.waitForTimeout(100);

  const pictures = await perform(page, positionals.join(';'));
  if (pictures.length === 0) throw new Error('The script takes no pictures.');
  await writeFile(values.out, await sheet(page, pictures));
  console.log(`${values.out}: ${pictures.length} pictures`);
} finally {
  await browser.close();
  await server.close();
}
