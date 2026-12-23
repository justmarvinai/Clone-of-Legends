/** Sounds computed from formulas. Pure functions, so tests can check them without an audio device. */

export type Sound = Float32Array<ArrayBuffer>;
type Recipe = (rate: number) => Sound;

/** Repeatable noise: the same sound is generated on every device. */
function noiseSource(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2147483648 - 1;
  };
}

/** Low-pass filter of second order. `cutoff` may change over time. */
function lowPass(): (input: number, cutoff: number, rate: number, resonance?: number) => number {
  let low = 0;
  let band = 0;
  return (input, cutoff, rate, resonance = 0.8) => {
    const f = Math.min(1.2, 2 * Math.sin((Math.PI * Math.min(cutoff, rate / 6)) / rate));
    low += f * band;
    band += f * (input - low - resonance * band);
    return low;
  };
}

const decay = (t: number, seconds: number) => Math.exp(-t / seconds);
const attack = (t: number, seconds: number) => Math.min(1, t / seconds);

function render(rate: number, seconds: number, peak: number, sample: (t: number) => number): Sound {
  const length = Math.ceil(rate * seconds);
  const out = new Float32Array(length);
  let loudest = 1e-6;
  for (let i = 0; i < length; i++) {
    out[i] = sample(i / rate);
    loudest = Math.max(loudest, Math.abs(out[i]));
  }
  const fade = Math.min(length, Math.ceil(rate * 0.012));
  for (let i = 0; i < length; i++) {
    out[i] *= (peak / loudest) * Math.min(1, (length - i) / fade);
  }
  return out;
}

/** Gunshot: crack, body and a tail that closes. `size` scales length and depth. */
function shot(size: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const body = lowPass();
    const tail = lowPass();
    let phase = 0;
    return render(rate, 0.28 + size * 0.42, 0.9, (t) => {
      const n = noise();
      phase += (70 + 190 * decay(t, 0.02)) / rate / Math.sqrt(size);
      const crack = n * decay(t, 0.0035) * 1.3;
      const thump = Math.sin(phase * Math.PI * 2) * decay(t, 0.05 * size + 0.02) * 1.5;
      const roar = body(n, 2600 * decay(t, 0.09 * size) + 260, rate) * decay(t, 0.055 * size + 0.02) * 1.5;
      const echo = tail(n, 700, rate) * decay(t, 0.14 * size) * attack(t, 0.03) * 0.5;
      return Math.tanh((crack + thump + roar + echo) * 1.4);
    });
  };
}

/** Dry thud of a hit on straw and wood. */
function thud(size: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const rustle = lowPass();
    let phase = 0;
    return render(rate, 0.18 + size * 0.12, 0.75, (t) => {
      const n = noise();
      phase += (95 + 130 * decay(t, 0.012)) / rate / size;
      const knock = Math.sin(phase * Math.PI * 2) * decay(t, 0.035 * size);
      return knock + rustle(n, 3200 * decay(t, 0.05) + 500, rate, 1.2) * decay(t, 0.04 * size) * 0.9;
    });
  };
}

/** Moving air. The filter rises and falls like something passing by. */
function whoosh(seconds: number, high: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const filter = lowPass();
    return render(rate, seconds, 0.6, (t) => {
      const arc = Math.sin((Math.PI * t) / seconds);
      return filter(noise(), 250 + high * arc * arc, rate, 0.35) * arc * arc;
    });
  };
}

/** Something heavy that rolls or slides over stone. */
function rumble(seconds: number, depth: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const low = lowPass();
    return render(rate, seconds, 0.7, (t) => {
      const arc = attack(t, 0.05) * Math.min(1, (seconds - t) / 0.08);
      const bumps = 0.55 + 0.45 * Math.sin(t * 74 + Math.sin(t * 31) * 2.4);
      return Math.tanh(low(noise(), depth, rate, 0.5) * 3) * arc * bumps;
    });
  };
}

/** Struck bell from inharmonic partials. */
function bell(pitch: number, seconds: number, partials: readonly number[]): Recipe {
  return (rate) =>
    render(rate, seconds, 0.55, (t) => {
      let sum = 0;
      for (let i = 0; i < partials.length; i++) {
        sum +=
          (Math.sin(2 * Math.PI * pitch * partials[i] * t) * decay(t, (seconds * 0.3) / (1 + i * 0.7))) /
          (1 + i * 0.6);
      }
      return sum * attack(t, 0.002);
    });
}

function layer(...parts: readonly [Recipe, number, number][]): Recipe {
  return (rate) => {
    const rendered = parts.map(([recipe, gain, delay]) => ({
      data: recipe(rate),
      gain,
      at: Math.round(delay * rate),
    }));
    const out = new Float32Array(Math.max(...rendered.map(({ data, at }) => data.length + at)));
    for (const { data, gain, at } of rendered)
      for (let i = 0; i < data.length; i++) out[i + at] += data[i] * gain;
    let loudest = 1e-6;
    for (const value of out) loudest = Math.max(loudest, Math.abs(value));
    for (let i = 0; i < out.length; i++) out[i] *= 0.85 / loudest;
    return out;
  };
}

const CHURCH = [1, 2.02, 2.41, 3.01, 4.2];

/** One entry per sound name. */
export const recipes = {
  shot: shot(0.7, 11),
  ricochet: layer([shot(1, 23), 1, 0], [bell(1480, 0.35, [1, 1.51, 2.73]), 0.22, 0.05]),
  blast: layer([shot(1.6, 31), 1, 0], [whoosh(0.32, 2200, 5), 0.5, 0.03]),
  cannon: layer([shot(2.6, 47), 1, 0], [bell(196, 2.2, CHURCH), 0.5, 0.01]),
  aim: layer([bell(392, 1.1, CHURCH), 0.45, 0], [whoosh(1, 1500, 77), 0.4, 0]),
  smoke: layer([thud(1.1, 13), 0.5, 0], [whoosh(0.9, 1300, 17), 0.8, 0.02]),
  blink: layer([whoosh(0.22, 4200, 3), 0.7, 0], [bell(880, 0.4, [1, 1.5, 2.25]), 0.35, 0.02]),
  hit: thud(0.8, 7),
  hitHeavy: thud(1.6, 9),
  hurt: thud(1.25, 19),
  fall: layer([thud(1.5, 29), 0.8, 0], [whoosh(0.4, 2600, 37), 0.7, 0.04]),
  bolt: layer([bell(311, 0.4, [1, 1.34, 2.1]), 0.5, 0], [whoosh(0.3, 1700, 41), 0.6, 0]),
  bellBlow: layer([thud(1.5, 51), 0.9, 0], [bell(311, 0.55, CHURCH), 0.4, 0.004]),
  gate: layer(
    [thud(2.3, 53), 1, 0],
    [thud(1.1, 57), 0.6, 0.05],
    [bell(466, 0.3, [1, 1.7, 2.9]), 0.22, 0.02],
    [rumble(0.3, 500, 59), 0.35, 0],
  ),
  brace: layer([thud(1.3, 61), 0.8, 0], [bell(587, 0.35, [1, 1.62, 2.6, 3.4]), 0.35, 0.01]),
  throwBack: layer(
    [shot(1.9, 63), 0.6, 0],
    [bell(247, 1, CHURCH), 0.6, 0],
    [whoosh(0.35, 2400, 65), 0.6, 0.02],
  ),
  charge: layer([rumble(0.55, 420, 67), 0.8, 0], [whoosh(0.5, 1500, 69), 0.6, 0]),
  crash: layer([thud(2.4, 71), 1, 0], [bell(392, 0.4, [1, 1.45, 2.3]), 0.3, 0]),
  slide: layer([rumble(0.62, 520, 73), 1, 0], [bell(196, 0.9, CHURCH), 0.25, 0]),
  vice: layer([shot(2.4, 79), 0.7, 0], [thud(2.6, 81), 1, 0], [bell(147, 2.2, CHURCH), 0.7, 0.01]),
  toll: layer([bell(220, 2, CHURCH), 1, 0], [bell(110, 1.6, [1, 2.01]), 0.4, 0]),
  tap: thud(0.45, 83),
  seed: layer([whoosh(0.12, 2600, 87), 0.6, 0], [thud(0.35, 89), 0.5, 0]),
  tower: layer(
    [bell(294, 0.8, [1, 1.5, 2.25, 3.01]), 0.7, 0],
    [whoosh(0.4, 2100, 91), 0.7, 0],
    [shot(1.1, 93), 0.3, 0],
  ),
  drop: layer([thud(0.7, 97), 0.7, 0], [whoosh(0.25, 1800, 99), 0.4, 0.02]),
  deny: bell(155, 0.14, [1, 1.06]),
  ready: bell(1175, 0.3, [1, 2.01]),
  level: layer([bell(523, 0.9, CHURCH), 0.6, 0], [bell(784, 1, CHURCH), 0.6, 0.09]),
} satisfies Record<string, Recipe>;

export type SoundName = keyof typeof recipes;
