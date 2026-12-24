/**
 * Shows any spot of a map at any minute of a real match between bots, without the interface.
 * Open /tools/look/?map=meridian&time=300&x=0&y=0&zoom=32 while `pnpm dev` runs, or use tools/look/shoot.ts.
 */
import { SnapshotBuffer, TICK_MS } from '../../src/client/game/snapshots.ts';
import { Picture } from '../../src/client/render/picture.ts';
import type { QualityLevel } from '../../src/client/render/quality.ts';
import { content } from '../../src/content/index.ts';
import { effectDamage } from '../../src/sim/abilities/blocks.ts';
import type { Unit } from '../../src/sim/core/unit.ts';
import { createBarrier } from '../../src/sim/systems/barriers.ts';
import { giveShield } from '../../src/sim/systems/damage.ts';
import { killUnit } from '../../src/sim/systems/death.ts';
import { createZone } from '../../src/sim/systems/zones.ts';
import { SimHost } from '../../src/worker/host.ts';

const params = new URLSearchParams(location.search);
const number = (name: string, fallback: number) => Number(params.get(name) ?? fallback);
const map = params.get('map') ?? 'meridian';
const champion = params.get('champion') ?? 'juno';
const quality = (params.get('quality') ?? 'high') as QualityLevel;

const canvas = document.querySelector('canvas')!;
const seat = { team: number('team', 0) as 0 | 1, role: 'mid' as const, talismans: [], oaths: [] };
const host = new SimHost({
  seed: number('seed', 1),
  map,
  champion,
  level: 1,
  ...(map === 'meridian' ? { seat } : {}),
});
const present = host.world.heroes.map(({ def }) => def.id);
const started = performance.now();
const assets = await Picture.fetch(map, present.length > 0 ? present : [champion], () => {});
const loaded = performance.now();
const picture = new Picture(canvas, map, assets, quality);
const built = performance.now();
picture.setViewer(host.player.id, host.player.team as 0 | 1);
picture.setQuality(quality, false);
const snapshots = new SnapshotBuffer();
const none = { x: 0, y: 0, pointerX: 0, pointerY: 0, pointerInside: false };
let clock = 0;
let visuals: string[] | undefined;

/** Lets the match run on. Only the last second reaches the picture. */
function play(seconds: number): number {
  const ticks = Math.round((seconds * 1000) / TICK_MS);
  for (let i = 0; i < ticks; i++) {
    const message = host.tick();
    const view = host.report();
    if (view) {
      if (params.has('reveal')) view.sight.bits.fill(255);
      picture.world.follow(view);
    }
    // The table of names only comes when it has grown.
    if (message.visuals) visuals = message.visuals;
    else if (visuals && ticks - i <= 60) message.visuals = visuals;
    if (ticks - i > 60) {
      host.recycle(message.buffer);
      continue;
    }
    snapshots.push(message, message.tick * TICK_MS);
    snapshots.sample((message.tick + 1) * TICK_MS + 3, (event) => picture.effects.onEvent(event));
    clock += TICK_MS / 1000;
    if (i % 2 === 0) picture.advance(snapshots, TICK_MS / 500, clock, host.player.id, null);
  }
  return host.world.time;
}

function shoot(x: number, y: number, zoom: number): string {
  const { rig, stage } = picture;
  rig.locked = false;
  rig.distance = zoom;
  rig.centerOn(x, y);
  for (let i = 0; i < 2; i++) {
    rig.update(0.001, undefined, none, stage.width, stage.height);
    rig.distance = zoom;
    picture.advance(snapshots, 0.001, clock, host.player.id, null);
    picture.render(host.player.id);
  }
  return `calls ${stage.counts.calls}, triangles ${Math.round(stage.counts.triangles / 1000)}k`;
}

/** Puts one named effect next to the player, whatever kind of effect it is. */
function show(visual: string, seconds: number): void {
  const { world, player } = host;
  const { x, y } = player;
  const radius = number('radius', 3);
  const all = /^item\.(umbrella|kettle|embers)|^talisman\.(cinder|waygate)|smoke/;
  if (content.units.some(({ id, kind }) => id === visual && kind === 'monster')) {
    // A monster that is angry at the player, who can take a beating.
    const beast = world.spawn({ def: visual, team: 2, x: x + 4.5, y, facing: Math.PI });
    player.health = player.stats.health;
    effectDamage(world, player, beast, { amount: 1, type: 'true', visual: 'item.tally' });
  } else if (visual === 'taunt') world.issue(player.id, { type: 'taunt' });
  else if (visual === 'recall') world.issue(player.id, { type: 'cast', slot: 'B', x, y });
  else if (visual === 'pings') {
    for (const [i, ping] of (['look', 'danger', 'coming', 'help', 'missing'] as const).entries()) {
      world.emit({ type: 'ping', unit: player.id, team: 0, ping, x: x - 6 + i * 3, y: y + 3, target: 0 });
    }
  } else if (visual === 'shield') {
    for (const unit of world.heroes) giveShield(world, unit, 300, 5, unit);
  } else if (visual === 'fall') {
    // Brings down the closest standing structure.
    const gap = (unit: Unit) => Math.hypot(unit.x - x, unit.y - y);
    const standing = world.units.filter(({ def, alive }) => def.kind === 'structure' && alive);
    const target = standing.reduce((best, next) => (gap(next) < gap(best) ? next : best));
    killUnit(world, target, player);
  } else if (visual === 'item.screen') {
    const place = { x: x + 1.3, y, dirX: 1, dirY: 0, width: 3.8 };
    createBarrier(world, player, { visual, ...place, duration: 3, screen: true });
  } else if (visual === 'talisman.slipstream') {
    for (const share of [0.15, 0.5, 0.85]) {
      createZone(world, player, { visual, x: x + 16 * share, y, radius: 3.2, duration: 6 });
    }
  } else if (all.test(visual)) createZone(world, player, { visual, x, y, radius, duration: 5 });
  else world.emit({ type: 'burst', unit: player.id, visual, x, y, dirX: 1, dirY: 0, radius });
  play(seconds);
}

/**
 * One order of the command line: `x,y[,zoom]`, `hero[,zoom]`, `fight[,zoom]` or the id of a unit like `colossus`. In front of it may stand
 * `+30` to let the match run on, or `fx item.umbrella 0.3` to see an effect at that age. `fx fall 0.8` brings
 * down the structure next to the player, `fx eclipse 3` calls a monster that attacks the player.
 */
function visit(order: string): string {
  const words = order.split(' ');
  const parts = words.pop()!.split(',');
  if (words[0] === 'fx') show(words[1], Number(words[2] ?? 0.3));
  else if (words.length) play(Number(words[0]));
  const { world, player } = host;
  const heroes = world.units.filter(({ hero, alive }) => hero && alive);
  const crowd = (a: Unit) => heroes.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 14).length;
  const middle =
    parts[0] === 'hero'
      ? player
      : parts[0] === 'fight'
        ? heroes.reduce((best, next) => (crowd(next) > crowd(best) ? next : best))
        : world.units.find(({ def, alive }) => alive && def.id === parts[0]);
  const [x, y] = middle ? [middle.x, middle.y] : [Number(parts[0]), Number(parts[1])];
  const report = shoot(x, y, Number(parts[middle ? 1 : 2] ?? 32));
  const { size } = picture.actors.actors;
  return `${report}, at ${x.toFixed(0)},${y.toFixed(0)}, clock ${world.time.toFixed(0)}, figures ${size}`;
}

picture.resize(innerWidth, innerHeight);
if (params.has('stand')) {
  const [x, y] = params.get('stand')!.split(',').map(Number);
  Object.assign(host.player, { x, y });
}
play(Math.max(0.1, number('time', 0.1)));
// The light needs a moment to settle on the first picture.
for (let i = 0; i < 40; i++) picture.world.update(0.05, picture.rig, []);
visit('hero');

const look = { visit, picture, host, times: { load: loaded - started, build: built - loaded } };
declare global {
  interface Window {
    look: typeof look;
  }
}
window.look = look;
