import type { SimEvent } from '../../sim/core/events.ts';
import { attacks, bursts, type Cue, casts, hits, SILENT_HITS, taunts, windups } from './cues.ts';
import { recipes, type SoundName } from './sounds.ts';

const HEARING = 26;
/** Samples per second of the generated sounds. Enough for everything up to 12 kHz. */
const RATE = 24_000;
/** The same sound cannot start twice within this time, which keeps area hits from becoming noise. */
const MIN_GAP = 0.035;

/** What the mixer needs to know about a unit. */
export interface Source {
  view: { x: number; y: number; team: number; stance: number };
  def: { id: string; kind: string; look?: string; attack: { visual: string } | null };
}

/** Plays the generated sounds with position and volume. Silent until the first click allows audio. */
export class Mixer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundName, number>();
  private volume = 0.6;
  /** Channels that can be broken off, by unit. */
  private readonly running = new Map<number, AudioBufferSourceNode>();
  readonly ear = { x: 0, y: 0 };
  player = 0;
  team = 0;

  /** Must be called from a click or key press. */
  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    this.master = context.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(limiter).connect(context.destination);
    this.context = context;
    this.prepare(Object.entries(recipes) as [SoundName, (typeof recipes)[SoundName]][], context);
  }

  /** Computes the sounds one after the other between the frames, so that nothing stutters. */
  private prepare(queue: [SoundName, (typeof recipes)[SoundName]][], context: AudioContext): void {
    const next = queue.shift();
    if (!next || this.context !== context) return;
    const data = next[1](RATE);
    const buffer = context.createBuffer(1, data.length, RATE);
    buffer.copyToChannel(data, 0);
    this.buffers.set(next[0], buffer);
    setTimeout(() => this.prepare(queue, context));
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master && this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.02);
  }

  play(name: SoundName, gain = 1, x = this.ear.x, y = this.ear.y): AudioBufferSourceNode | null {
    const { context, master } = this;
    const buffer = this.buffers.get(name);
    if (!context || !master || !buffer || this.volume === 0) return null;
    const now = context.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < MIN_GAP) return null;
    const distance = Math.hypot(x - this.ear.x, y - this.ear.y);
    const loudness = gain * Math.max(0, 1 - distance / HEARING) ** 1.5;
    if (loudness < 0.01) return null;
    this.lastPlayed.set(name, now);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    const level = context.createGain();
    level.gain.value = loudness;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.7, Math.min(0.7, (x - this.ear.x) / 20));
    source.connect(level).connect(pan).connect(master);
    source.start();
    return source;
  }

  /** Plays the sound that belongs to something a unit does. */
  private cue(cue: Cue | undefined, at: Source | undefined, share = 1): AudioBufferSourceNode | null {
    return cue && at ? this.play(cue[0], cue[1] * share, at.view.x, at.view.y) : null;
  }

  onEvent(event: SimEvent, locate: (id: number) => Source | undefined): void {
    switch (event.type) {
      case 'attackLaunch': {
        const from = locate(event.unit);
        const share = event.unit === this.player || from?.def.kind !== 'champion' ? 1 : 0.7;
        const visual = from?.def.attack?.visual;
        // Some champions have a second weapon, or a larger one for a while.
        if (from && visual)
          this.cue(attacks[`${visual}.${from.view.stance}`] ?? attacks[visual], from, share);
        break;
      }
      case 'castStart': {
        const sound = this.cue(windups[event.ability], locate(event.unit));
        if (sound) this.running.set(event.unit, sound);
        break;
      }
      case 'castCancel':
        this.running.get(event.unit)?.stop();
        this.running.delete(event.unit);
        break;
      case 'castRelease':
        this.running.delete(event.unit);
        this.cue(casts[event.ability], locate(event.unit));
        break;
      case 'burst': {
        const sound = bursts[event.visual];
        if (sound) this.play(sound[0], sound[1], event.x, event.y);
        break;
      }
      case 'damage':
        this.onHit(event);
        break;
      case 'death':
        this.onDeath(event, locate(event.unit)?.def.kind);
        break;
      case 'blink':
        this.play('blink', 0.7, event.toX, event.toY);
        break;
      case 'castRejected':
      case 'refused':
        if (event.unit === this.player) this.play('deny', 0.5);
        break;
      case 'taunt': {
        const who = locate(event.unit);
        if (who) this.cue(taunts[who.def.look ?? who.def.id], who);
        break;
      }
      case 'levelUp':
        if (event.unit === this.player) this.play('level', 0.5);
        break;
      default:
        this.onMatch(event, locate);
    }
  }

  /** Money, signs and the big moments. News are heard everywhere, no matter how far away they happen. */
  private onMatch(event: SimEvent, locate: (id: number) => Source | undefined): void {
    switch (event.type) {
      case 'gold':
        // Steady income is silent.
        if (event.unit === this.player && event.amount > 5) this.play('coin', 0.3);
        break;
      case 'shopping':
        if (event.unit === this.player) this.play(event.done === 'buy' ? 'buy' : 'sell', 0.5);
        break;
      case 'ping':
        this.play(event.ping === 'danger' || event.ping === 'missing' ? 'pingDanger' : 'ping', 0.55);
        break;
      case 'takedown': {
        const { killer, victim, helpers } = event;
        if (killer === this.player) this.play('takedown', 0.9);
        else if (victim === this.player) this.play('slain', 0.9);
        else if (helpers.includes(this.player)) this.play('assist', 0.7);
        break;
      }
      case 'crack':
        this.cue(['crack', 0.8], locate(event.unit));
        break;
      case 'fallen': {
        const at = locate(event.unit);
        this.cue([event.def.startsWith('tower') ? 'collapse' : 'extinguish', 1], at);
        this.play(event.team === this.team ? 'badNews' : 'goodNews', 0.45);
        break;
      }
      case 'relit':
        this.cue(['relight', 0.8], locate(event.unit));
        break;
      case 'news':
        if (event.news === 'waves') this.play('call', 0.6);
        else if (event.news === 'eclipseUp' || event.news === 'colossusUp') this.play('roar', 0.55);
        else if (event.news.endsWith('Down')) {
          this.play(event.team === this.team ? 'goodNews' : 'badNews', 0.45);
        }
        break;
      case 'victory':
        this.play(event.team === this.team ? 'victory' : 'defeat', 0.9);
        break;
    }
  }

  private onDeath({ x, y }: Extract<SimEvent, { type: 'death' }>, kind: string | undefined): void {
    // A structure is heard when it falls.
    if (kind !== 'structure') this.play(kind === 'minion' || kind === 'ward' ? 'drop' : 'fall', 0.7, x, y);
  }

  private onHit({ target, source, amount, visual, x, y }: Extract<SimEvent, { type: 'damage' }>): void {
    const own = hits[visual];
    if (own) {
      this.play(own[0], own[1], x, y);
      return;
    }
    if (target === this.player) {
      // Small pricks of minions stay small.
      this.play('hurt', Math.min(0.8, 0.25 + amount / 120));
      return;
    }
    if (SILENT_HITS.has(visual)) return;
    const mine = source === this.player ? 1 : 0.5;
    this.play(amount > 180 ? 'hitHeavy' : 'hit', Math.min(1, 0.45 + amount / 400) * mine, x, y);
  }

  dispose(): void {
    void this.context?.close();
    this.context = null;
  }
}
