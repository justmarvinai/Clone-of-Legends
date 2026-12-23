import type { SimEvent } from '../../sim/core/events.ts';
import { recipes, type SoundName } from './synth.ts';

const HEARING = 26;
/** The same sound cannot start twice within this time, which keeps area hits from becoming noise. */
const MIN_GAP = 0.035;

const castSounds: Record<string, SoundName> = {
  'juno.ricochet': 'ricochet',
  'juno.recoil': 'blast',
  'juno.canonize': 'cannon',
  'juno.censer': 'smoke',
  'straw.bolt': 'bolt',
};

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

  onEvent(event: SimEvent, locate: (id: number) => { x: number; y: number } | undefined): void {
    switch (event.type) {
      case 'attackLaunch': {
        const from = locate(event.unit);
        if (from && event.unit === this.player) this.play('shot', 0.55, from.x, from.y);
        break;
      }
      case 'castStart':
        if (event.windup >= 0.8) this.play('aim', 0.6);
        break;
      case 'castRelease': {
        const name = castSounds[event.ability];
        const from = locate(event.unit);
        if (name && from) this.play(name, event.ability === 'juno.canonize' ? 1 : 0.75, from.x, from.y);
        break;
      }
      case 'damage':
        if (event.target === this.player) this.play('hurt', 0.8);
        else
          this.play(
            event.amount > 180 ? 'hitHeavy' : 'hit',
            Math.min(1, 0.45 + event.amount / 400),
            event.x,
            event.y,
          );
        break;
      case 'death':
        this.play('fall', 0.8, event.x, event.y);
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

  dispose(): void {
    void this.context?.close();
    this.context = null;
  }
}
