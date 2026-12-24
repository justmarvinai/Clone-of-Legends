import { TICK_RATE } from '../sim/core/constants.ts';
import { SimHost } from './host.ts';
import type { FromWorker, ToWorker } from './protocol.ts';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const TICK_MS = 1000 / TICK_RATE;
/** After a long pause (sleeping laptop, background tab) the lost time is skipped, not replayed. */
const MAX_BACKLOG_MS = 100;

let host: SimHost | null = null;
let paused = false;
let nextTickAt = 0;

function send(message: FromWorker, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer);
}

function loop(): void {
  const now = performance.now();
  if (host && !paused) {
    if (now - nextTickAt > MAX_BACKLOG_MS) nextTickAt = now;
    while (nextTickAt <= now) {
      const snapshot = host.tick();
      send(snapshot, [snapshot.buffer]);
      const view = host.report();
      if (view) send({ type: 'match', view }, [view.sight.bits.buffer]);
      const minds = host.minds();
      if (minds) send({ type: 'minds', view: minds });
      nextTickAt += TICK_MS;
    }
  }
  setTimeout(loop, Math.max(0, nextTickAt - performance.now() - 1));
}

scope.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  switch (data.type) {
    case 'start':
      host = new SimHost(data, () => performance.now());
      paused = false;
      nextTickAt = performance.now();
      send({ type: 'ready', player: host.player.id, team: host.player.team === 1 ? 1 : 0 });
      break;
    case 'command':
      host?.command(data.seq, data.command);
      break;
    case 'train':
      host?.train(data.command);
      break;
    case 'pause':
      paused = data.on;
      nextTickAt = performance.now();
      break;
    case 'recycle':
      host?.recycle(data.buffer);
      break;
  }
};

loop();
