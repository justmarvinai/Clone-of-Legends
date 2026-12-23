import type { SimEvent } from '../../sim/core/events.ts';
import { recipes, type SoundName } from './synth.ts';

const HEARING = 26;
/** The same sound cannot start twice within this time, which keeps area hits from becoming noise. */
const MIN_GAP = 0.035;

/** Name and loudness per ability, burst and attack. */
const castSounds: Record<string, readonly [SoundName, number]> = {
  'juno.ricochet': ['ricochet', 0.75],
  'juno.recoil': ['blast', 0.75],
  'juno.canonize': ['cannon', 1],
  'juno.censer': ['smoke', 0.75],
  'brannoch.gate': ['gate', 0.8],
  'brannoch.brace': ['brace', 0.6],
  'brannoch.charge': ['charge', 0.7],
  'brannoch.vice': ['slide', 0.9],
};
const burstSounds: Record<string, readonly [SoundName, number]> = {
  'brannoch.toll': ['toll', 0.7],
  'brannoch.release': ['throwBack', 0.8],
  'brannoch.crash': ['crash', 0.85],
  'brannoch.vice': ['vice', 1],
};
const attackSounds: Record<string, readonly [SoundName, number]> = {
  'juno.attack': ['shot', 0.55],
  'brannoch.attack': ['bellBlow', 0.6],
  'minion.mallet': ['tap', 0.22],
  'minion.seed.dawn': ['seed', 0.16],
  'minion.seed.dusk': ['seed', 0.16],
  'tower.dawn': ['tower', 0.7],
  'tower.dusk': ['tower', 0.7],
};
/** Hits that already sound with the attack itself. */
const SILENT_HITS = new Set(['minion.mallet', 'minion.seed.dawn', 'minion.seed.dusk', 'brannoch.attack']);

/** What the mixer needs to know about a unit. */
export interface Source {
  view: { x: number; y: number };
  def: { kind: string; attack: { visual: string } | null };
}

/** Plays the generated sounds with position and volume. Silent until the first click allows audio. */
export class Mixer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundName, number>();
  private volume = 0.6;
  readonly ear = { x: 0, y: 0 };
  player = 0;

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
    for (const [name, recipe] of Object.entries(recipes)) {
      const data = recipe(context.sampleRate);
      const buffer = context.createBuffer(1, data.length, context.sampleRate);
      buffer.copyToChannel(data, 0);
      this.buffers.set(name as SoundName, buffer);
    }
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master && this.context) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.02);
  }

  play(name: SoundName, gain = 1, x = this.ear.x, y = this.ear.y): void {
    const { context, master } = this;
    const buffer = this.buffers.get(name);
    if (!context || !master || !buffer || this.volume === 0) return;
    const now = context.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < MIN_GAP) return;
    const distance = Math.hypot(x - this.ear.x, y - this.ear.y);
    const loudness = gain * Math.max(0, 1 - distance / HEARING) ** 1.5;
    if (loudness < 0.01) return;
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
  }

  onEvent(event: SimEvent, locate: (id: number) => Source | undefined): void {
    switch (event.type) {
      case 'attackLaunch': {
        const from = locate(event.unit);
        const sound = from?.def.attack && attackSounds[from.def.attack.visual];
        if (from && sound) {
          const share = event.unit === this.player || from.def.kind !== 'champion' ? 1 : 0.7;
          this.play(sound[0], sound[1] * share, from.view.x, from.view.y);
        }
        break;
      }
      case 'castStart':
        if (event.ability === 'juno.canonize') {
          const from = locate(event.unit);
          if (from) this.play('aim', 0.6, from.view.x, from.view.y);
        }
        break;
      case 'castRelease': {
        const sound = castSounds[event.ability];
        const from = locate(event.unit);
        if (sound && from) this.play(sound[0], sound[1], from.view.x, from.view.y);
        break;
      }
      case 'burst': {
        const sound = burstSounds[event.visual];
        if (sound) this.play(sound[0], sound[1], event.x, event.y);
        break;
      }
      case 'damage':
        this.onHit(event);
        break;
      case 'death':
        this.play(locate(event.unit)?.def.kind === 'minion' ? 'drop' : 'fall', 0.7, event.x, event.y);
        break;
      case 'blink':
        this.play('blink', 0.7, event.toX, event.toY);
        break;
      case 'castRejected':
        if (event.unit === this.player) this.play('deny', 0.5);
        break;
      case 'levelUp':
        if (event.unit === this.player) this.play('level', 0.5);
        break;
    }
  }

  private onHit({ target, source, amount, visual, x, y }: Extract<SimEvent, { type: 'damage' }>): void {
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
