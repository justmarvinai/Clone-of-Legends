import { content } from '../../../content/index.ts';
import { borderAt } from '../../../sim/core/daylight.ts';
import type { UnitKind } from '../../../sim/core/defs.ts';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import { TIER } from '../../../sim/core/mapdef.ts';
import { FLAG, type HeroView, type MatchView, type UnitView } from '../../../worker/protocol.ts';
import type { PingMark } from '../../game/match.ts';
import { portraits } from '../pictures.ts';
import { landOf } from './land.ts';
import { drawSign, PING_TONES, type Sign } from './signs.ts';

export const TONES = { self: '#9be07f', ally: '#6ea8f5', enemy: '#f0684f' } as const;
type Tone = keyof typeof TONES;

/** Darkness over what the team does not see, 0 to 255. The land has to stay readable. */
const FOG = 78;
const PING_SECONDS = 4;
/** An enemy that went out of sight stays on the map as a shadow for this long. */
const GHOST_SECONDS = 25;
/** Times of the camps are written down when they are closer than this. */
const CAMP_SOON = 60;

export interface Frame {
  view: MatchView;
  units: ReadonlyMap<number, UnitView>;
  corners: readonly { x: number; y: number }[];
  pings: readonly PingMark[];
  player: number;
  team: 0 | 1;
  /** Time of the match as the picture shows it. */
  now: number;
}

/** Draws the minimap. The land with light and fog only changes with a report, everything else with every call. */
export class MinimapPainter {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: CanvasRenderingContext2D;
  private readonly fog: CanvasRenderingContext2D;
  private readonly fogData: ImageData;
  private readonly map: MapDef;
  private readonly faces = new Map<string, HTMLImageElement>();
  private readonly kinds: readonly UnitKind[];
  private drawn: MatchView | null = null;
  /** Pixels per unit, and size of one pixel of the interface. */
  private scale = 1;
  private pixel = 1;

  constructor(canvas: HTMLCanvasElement, map: MapDef) {
    this.ctx = canvas.getContext('2d')!;
    this.map = map;
    this.base = document.createElement('canvas').getContext('2d')!;
    this.fog = document.createElement('canvas').getContext('2d')!;
    this.fog.canvas.width = map.width;
    this.fog.canvas.height = map.height;
    this.fogData = this.fog.createImageData(map.width, map.height);
    this.kinds = content.units.map(({ kind }) => kind);
  }

  /** Width in real pixels, and how many of them make one pixel of the interface. */
  resize(width: number, pixel: number): void {
    const height = Math.round((width * this.map.height) / this.map.width);
    for (const { canvas } of [this.ctx, this.base]) {
      canvas.width = width;
      canvas.height = height;
    }
    this.scale = width / this.map.width;
    this.pixel = pixel;
    this.drawn = null;
  }

  private px = (x: number) => (x + this.map.width / 2) * this.scale;
  private py = (y: number) => (this.map.height / 2 - y) * this.scale;

  draw(frame: Frame): void {
    const { ctx } = this;
    const { view, units, team, player } = frame;
    if (this.drawn !== view) this.drawBase(view);
    ctx.drawImage(this.base.canvas, 0, 0);
    this.drawPlaces(view, team);
    for (const unit of units.values()) this.drawUnit(unit, team);
    const self = units.get(player);
    if (self) this.drawWay(self);
    // Enemies last, they matter most. The own champion is on top of its friends.
    const heroes = view.heroes;
    for (let i = heroes.length - 1; i > 0; i--)
      if (heroes[i].team === team) this.drawHero(heroes[i], frame, 'ally');
    for (const hero of heroes) if (hero.team !== team) this.drawHero(hero, frame, 'enemy');
    this.drawHero(heroes[0], frame, 'self');
    this.drawCamera(frame.corners);
    for (const ping of frame.pings) this.drawPing(ping, frame.now);
  }

  /** Land in day and dusk, with the unseen parts darkened. */
  private drawBase(view: MatchView): void {
    this.drawn = view;
    const { base, map } = this;
    const { width, height } = base.canvas;
    const { day, dusk } = landOf(map);
    base.drawImage(dusk, 0, 0, width, height);
    base.save();
    base.beginPath();
    base.moveTo(0, 0);
    for (let y = map.height / 2; y >= -map.height / 2; y -= 2)
      base.lineTo(this.px(borderAt(view.fronts, y)), this.py(y));
    base.lineTo(0, height);
    base.clip();
    base.drawImage(day, 0, 0, width, height);
    base.restore();

    const { cols, rows, bits } = view.sight;
    const { data } = this.fogData;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = (rows - 1 - row) * cols + col;
        data[row * cols * 4 + col * 4 + 3] = bits[i >> 3] & (1 << (i & 7)) ? 0 : FOG;
      }
    }
    this.fog.putImageData(this.fogData, 0, 0);
    base.imageSmoothingEnabled = true;
    base.drawImage(this.fog.canvas, 0, 0, width, height);
  }

  private sign(sign: Sign, x: number, y: number, size: number, colour: string, alpha = 1): void {
    drawSign(this.ctx, sign, this.px(x), this.py(y), size * this.pixel, colour, alpha);
  }

  private label(words: string, x: number, y: number, colour: string): void {
    const { ctx, pixel } = this;
    ctx.font = `700 ${12 * pixel}px "Alegreya Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3 * pixel;
    ctx.strokeStyle = '#17161fd0';
    ctx.strokeText(words, this.px(x), this.py(y));
    ctx.fillStyle = colour;
    ctx.fillText(words, this.px(x), this.py(y));
  }

  /** Structures, camps, giants and posts. */
  private drawPlaces({ structures, camps, giants, posts, time }: MatchView, team: 0 | 1): void {
    for (const { x, y, holder } of posts) {
      const colour = holder < 0 ? '#d8ccb8' : holder === team ? TONES.ally : TONES.enemy;
      this.sign('eye', x, y, 7, colour, holder < 0 ? 0.7 : 1);
    }
    for (const { camp, x, y, up, returnsAt } of camps) {
      const large = this.map.match?.rules.camps[camp].buff !== undefined && camp !== 'mosshorn';
      const left = Math.ceil(returnsAt - time);
      if (up)
        this.sign(
          'camp',
          x,
          y,
          large ? 6 : 4.2,
          camp === 'thornmane' ? '#ff9a55' : camp === 'stillhorn' ? '#7fd4e8' : '#f3d58a',
        );
      else if (left > 0 && left <= CAMP_SOON) this.label(String(left), x, y, '#f3d58a');
    }
    for (const { x, y, tier, alive, guarded, returnsAt, team: owner } of structures) {
      const colour = owner === team ? TONES.ally : TONES.enemy;
      if (alive) {
        const sign = tier === TIER.daywell ? 'daywell' : tier === TIER.beacon ? 'beacon' : 'tower';
        this.sign(sign, x, y, tier === TIER.daywell ? 9 : 6, colour, guarded ? 0.8 : 1);
      } else if (returnsAt > time) this.label(String(Math.ceil(returnsAt - time)), x, y, colour);
    }
    for (const { kind, up, x, y } of giants) {
      if (!up) continue;
      const pulse = 1 + Math.sin(time * 3) * 0.08;
      this.sign(kind, x, y, 10 * pulse, '#ffd27a');
    }
  }

  private drawUnit({ def, team, x, y, flags }: UnitView, own: 0 | 1): void {
    const kind = this.kinds[def];
    if (!(flags & FLAG.alive)) return;
    const { ctx, pixel } = this;
    if (kind === 'ward') {
      this.sign('lantern', x, y, 5, team === own ? '#ffe08a' : '#ff8f7a');
      return;
    }
    // Monsters in camps have their own signs. Those that march for a side count as minions.
    if (kind !== 'minion' && (kind !== 'monster' || team > 1)) return;
    ctx.fillStyle = team === own ? TONES.ally : TONES.enemy;
    const size = (kind === 'monster' ? 6 : 3) * pixel;
    ctx.fillRect(this.px(x) - size / 2, this.py(y) - size / 2, size, size);
  }

  /** Where the champion is walking. */
  private drawWay({ x, y, goalX, goalY, flags }: UnitView): void {
    if (!(flags & FLAG.moving) || Math.hypot(goalX - x, goalY - y) < 6) return;
    const { ctx, pixel } = this;
    ctx.strokeStyle = '#ffffffa0';
    ctx.lineWidth = 1.2 * pixel;
    ctx.setLineDash([3 * pixel, 3 * pixel]);
    ctx.beginPath();
    ctx.moveTo(this.px(x), this.py(y));
    ctx.lineTo(this.px(goalX), this.py(goalY));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private face(id: string): HTMLImageElement {
    let image = this.faces.get(id);
    if (!image) {
      image = new Image();
      image.src = portraits[id];
      this.faces.set(id, image);
    }
    return image;
  }

  private drawHero(hero: HeroView, { view, units }: Frame, tone: Tone): void {
    const unit = units.get(hero.id);
    // What stands in the picture right now is more exact than the report.
    const { x, y } = unit ?? hero;
    const unseen = unit ? 0 : view.time - hero.seenAt;
    if (!hero.alive || hero.seenAt < 0 || (tone === 'enemy' && unseen > GHOST_SECONDS)) return;
    const { ctx, pixel } = this;
    const radius = (tone === 'self' ? 11.5 : 10.5) * pixel;
    const [cx, cy] = [this.px(x), this.py(y)];
    const ghost = tone === 'enemy' && unseen > 0.4;
    ctx.save();
    ctx.globalAlpha = ghost ? 0.62 * (1 - unseen / GHOST_SECONDS) + 0.14 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#17161f';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const face = this.face(hero.def);
    if (face.complete) ctx.drawImage(face, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
    ctx.lineWidth = 2.2 * pixel;
    ctx.strokeStyle = TONES[tone];
    if (ghost) ctx.setLineDash([3 * pixel, 2.5 * pixel]);
    ctx.stroke();
    ctx.restore();
  }

  private drawCamera(corners: readonly { x: number; y: number }[]): void {
    const { ctx, pixel } = this;
    ctx.beginPath();
    for (const { x, y } of corners) ctx.lineTo(this.px(x), this.py(y));
    ctx.closePath();
    ctx.lineWidth = 3 * pixel;
    ctx.strokeStyle = '#17161f70';
    ctx.stroke();
    ctx.lineWidth = 1.4 * pixel;
    ctx.strokeStyle = '#fff6e0d0';
    ctx.stroke();
  }

  private drawPing({ ping, x, y, at }: PingMark, now: number): void {
    const age = now - at;
    if (age < 0 || age > PING_SECONDS) return;
    const { ctx, pixel } = this;
    const colour = PING_TONES[ping];
    const wave = (age * 1.4) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - wave) * Math.min(1, PING_SECONDS - age);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.4 * pixel;
    ctx.beginPath();
    ctx.arc(this.px(x), this.py(y), (6 + wave * 20) * pixel, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    this.sign(ping, x, y, 8, colour, Math.min(1, PING_SECONDS - age));
  }
}
