/** Sounds computed from formulas. Pure functions, so tests can check them without an audio device. */

export type Sound = Float32Array<ArrayBuffer>;
export type Recipe = (rate: number) => Sound;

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
export function shot(size: number, seed: number): Recipe {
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
export function thud(size: number, seed: number): Recipe {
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
export function whoosh(seconds: number, high: number, seed: number): Recipe {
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
export function rumble(seconds: number, depth: number, seed: number): Recipe {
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
export function bell(pitch: number, seconds: number, partials: readonly number[]): Recipe {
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

export function layer(...parts: readonly (readonly [Recipe, number, number])[]): Recipe {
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

/** Warm brass: harmonics that open up while the note swells. */
export function horn(pitch: number, seconds: number, bright = 1): Recipe {
  return (rate) => {
    let phase = 0;
    return render(rate, seconds, 0.55, (t) => {
      const swell = attack(t, 0.09) * Math.min(1, (seconds - t) / (seconds * 0.45));
      phase += (pitch * (1 + 0.004 * Math.sin(t * 34) * attack(t, 0.4))) / rate;
      let sum = 0;
      for (let i = 1; i <= 7; i++) {
        // Higher harmonics arrive later and leave earlier.
        sum += (Math.sin(2 * Math.PI * phase * i) * swell ** (1 + i * 0.35 * (2 - bright))) / i ** 1.15;
      }
      return sum;
    });
  };
}

/** Fire: hissing air with crackles in it. */
export function fire(seconds: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const body = lowPass();
    let spark = 0;
    return render(rate, seconds, 0.6, (t) => {
      const n = noise();
      if (n > 0.9994) spark = 1;
      spark *= 1 - 260 / rate;
      const arc = attack(t, 0.05) * decay(t, seconds * 0.45);
      return (body(n, 900 + 700 * Math.sin(t * 19), rate, 0.7) * 1.2 + spark * noise() * 0.9) * arc;
    });
  };
}

/** Voice of a large animal: a low buzz with a mouth that opens and closes. */
export function growl(pitch: number, seconds: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const throat = lowPass();
    const mouth = lowPass();
    let phase = 0;
    return render(rate, seconds, 0.75, (t) => {
      const arc = Math.sin(Math.PI * Math.min(1, t / seconds)) ** 0.7;
      phase += (pitch * (1 + 0.25 * arc + 0.06 * throat(noise(), 40, rate))) / rate;
      const buzz = 2 * (phase % 1) - 1;
      return Math.tanh((buzz + noise() * 0.35) * 1.2 * mouth(buzz, 260 + 900 * arc, rate, 0.45) * 2.4) * arc;
    });
  };
}

/** A shimmer that climbs for as long as somebody concentrates. */
export function rise(from: number, to: number, seconds: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const air = lowPass();
    const phases = [0, 0, 0];
    return render(rate, seconds, 0.5, (t) => {
      const share = t / seconds;
      const pitch = from * (to / from) ** share;
      let sum = 0;
      for (let i = 0; i < 3; i++) {
        phases[i] += (pitch * [1, 1.503, 2.006][i]) / rate;
        sum += Math.sin(2 * Math.PI * phases[i]) * (0.6 + 0.4 * Math.sin(t * (3 + i * 1.7) + i));
      }
      const swell = attack(t, 0.25) * (0.35 + 0.65 * share * share);
      return (sum * 0.3 + air(noise(), 500 + 2400 * share, rate, 0.6) * 0.5) * swell;
    });
  };
}

/** Partials of a church bell. */
export const CHURCH = [1, 2.02, 2.41, 3.01, 4.2];

/** A drop that falls into something wet. The larger, the deeper. */
export function drip(size: number): Recipe {
  return (rate) => {
    let phase = 0;
    const seconds = 0.12 + 0.1 * size;
    return render(rate, seconds, 0.6, (t) => {
      phase += ((420 / size) * (1 + 2.4 * Math.min(1, t / (0.05 * size + 0.02)) ** 2)) / rate;
      return Math.sin(2 * Math.PI * phase) * decay(t, 0.032 + 0.022 * size) * attack(t, 0.002);
    });
  };
}

/** A pen that scratches over paper, `strokes` times. */
export function scratch(seconds: number, strokes: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const high = lowPass();
    const low = lowPass();
    return render(rate, seconds, 0.45, (t) => {
      const n = noise();
      const stroke = Math.max(0, Math.sin((Math.PI * 2 * strokes * t) / seconds)) ** 0.6;
      const grain = 0.6 + 0.4 * Math.sin(t * 460 + 3 * Math.sin(t * 90));
      const end = Math.min(1, (seconds - t) / 0.03);
      return (high(n, 5200, rate, 0.8) - low(n, 1500, rate, 0.5)) * stroke * grain * end;
    });
  };
}

/** Steam that is let out: loud at once, then thinner and higher. */
export function hiss(seconds: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const high = lowPass();
    const low = lowPass();
    return render(rate, seconds, 0.55, (t) => {
      const n = noise();
      const share = t / seconds;
      const air = high(n, 6500 - 1500 * share, rate, 0.7) - low(n, 900 + 1400 * share, rate, 0.6);
      return air * attack(t, 0.008) * decay(t, seconds * 0.38);
    });
  };
}

/** Baa. A buzz with a trembling throat, and a mouth that opens and closes again. */
export function bleat(pitch: number, seconds: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const mouth = lowPass();
    const nose = lowPass();
    let phase = 0;
    return render(rate, seconds, 0.6, (t) => {
      const share = t / seconds;
      const arc = attack(t, 0.03) * Math.min(1, (1 - share) / 0.3);
      const tremble = 0.62 + 0.38 * Math.sin(t * Math.PI * 2 * 11);
      phase += (pitch * (1 + 0.1 * Math.sin(Math.PI * share) + 0.02 * tremble)) / rate;
      const buzz = 2 * (phase % 1) - 1 + noise() * 0.12;
      const open = 500 + 1300 * Math.sin(Math.PI * Math.min(1, share * 1.3));
      return (mouth(buzz, open, rate, 0.28) + 0.4 * nose(buzz, 2600, rate, 0.4)) * tremble * arc;
    });
  };
}

/** Many small dry knocks in a row: bones, hooves, falling stones. */
export function rattle(count: number, seconds: number, size: number, seed: number): Recipe {
  return (rate) => {
    const noise = noiseSource(seed);
    const starts = Array.from({ length: count }, (_, i) => ((i + 0.35 * noise()) / count) * seconds);
    const tones = starts.map(() => (1 + 0.45 * noise()) / size);
    return render(rate, seconds + 0.12 * size, 0.7, (t) => {
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const since = t - Math.max(0, starts[i]);
        if (since < 0 || since > 0.1 * size) continue;
        sum += Math.sin(2 * Math.PI * 620 * tones[i] * since) * decay(since, 0.012 * size);
        sum += noise() * decay(since, 0.004 * size) * 0.6;
      }
      return Math.tanh(sum);
    });
  };
}
