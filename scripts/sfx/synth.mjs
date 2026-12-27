/**
 * A small sound synthesizer for the game's own sound effects: noise, filters, struck and swept tones, a short room and
 * a level meter, in plain JavaScript. Nothing is sampled, so every sound made with it is the project's own. The noise
 * is seeded, so a recipe always makes the same sound.
 */

export const RATE = 44_100;
const TAU = Math.PI * 2;

/** A repeatable stream of numbers in [-1, 1). */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2_147_483_648 - 1;
  };
}

const samples = (seconds) => Math.max(1, Math.round(seconds * RATE));
/** A fixed value, or a function of time in seconds. */
const at = (value, t) => (typeof value === "function" ? value(t) : value);

/** White noise. */
export function white(seconds, seed) {
  const next = random(seed);
  return Float64Array.from({ length: samples(seconds) }, next);
}

/** Pink noise (Paul Kellet's filter): even to the ear, where white is all hiss. */
export function pink(seconds, seed) {
  const next = random(seed);
  const b = [0, 0, 0, 0, 0, 0, 0];
  return Float64Array.from({ length: samples(seconds) }, () => {
    const w = next();
    b[0] = 0.99886 * b[0] + w * 0.0555179;
    b[1] = 0.99332 * b[1] + w * 0.0750759;
    b[2] = 0.969 * b[2] + w * 0.153852;
    b[3] = 0.8665 * b[3] + w * 0.3104856;
    b[4] = 0.55 * b[4] + w * 0.5329522;
    b[5] = -0.7616 * b[5] - w * 0.016898;
    const out = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362;
    b[6] = w * 0.115926;
    return out * 0.11;
  });
}

/** A state variable filter whose cutoff may move with time. `kind` is "low", "band" or "high". */
export function filter(input, kind, cutoff, q = 0.8) {
  let s1 = 0;
  let s2 = 0;
  const k = 1 / q;
  return input.map((x, i) => {
    const g = Math.tan((Math.PI * Math.min(RATE * 0.45, Math.max(15, at(cutoff, i / RATE)))) / RATE);
    const a1 = 1 / (1 + g * (g + k));
    const v1 = a1 * (s1 + g * (x - s2));
    const v2 = s2 + g * v1;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    if (kind === "low") return v2;
    return kind === "band" ? v1 * k : x - k * v1 - v2;
  });
}

/** Multiplies by an envelope, a function of time in seconds. */
export const shape = (input, envelope) => input.map((x, i) => x * envelope(i / RATE));

/** Rises over `attack` seconds, then dies away, `decay` seconds to about a third. */
export const pluck = (attack, decay) => (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

/** A straight-line envelope through `[seconds, level]` points, smoothed at each. */
export const line = (points) => (t) => {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [t1, v1] = points[i];
    if (t > t1) continue;
    const [t0, v0] = points[i - 1];
    const x = (t - t0) / (t1 - t0);
    return v0 + (v1 - v0) * x * x * (3 - 2 * x);
  }
  return points.at(-1)[1];
};

/** The same through frequencies, moving evenly in pitch. */
export const glide = (points) => {
  const curve = line(points.map(([t, hz]) => [t, Math.log(hz)]));
  return (t) => Math.exp(curve(t));
};

/** A sine whose pitch may move with time. */
export function tone(seconds, hz, phase = 0) {
  let p = phase;
  return Float64Array.from({ length: samples(seconds) }, (_, i) => {
    p += at(hz, i / RATE) / RATE;
    return Math.sin(TAU * p);
  });
}

/** Something struck: `[hz, level, decay]` partials ringing together. */
export function struck(seconds, partials) {
  const out = new Float64Array(samples(seconds));
  for (const [hz, level, decay] of partials) {
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] += level * Math.sin(TAU * hz * t) * Math.exp(-t / decay) * Math.min(1, t / 0.0008);
    }
  }
  return out;
}

export const sum = (...parts) => {
  const out = new Float64Array(Math.max(...parts.map((part) => part.length)));
  for (const part of parts) for (let i = 0; i < part.length; i++) out[i] += part[i];
  return out;
};
export const gain = (input, level) => input.map((x) => x * level);
/** Rounds off peaks, which thickens a hit. */
export const drive = (input, amount) => input.map((x) => Math.tanh(x * amount) / Math.tanh(amount));

/** A stereo sound being put together. */
export class Mix {
  constructor(seconds) {
    this.left = new Float64Array(samples(seconds));
    this.right = new Float64Array(samples(seconds));
  }

  /** Lays `input` in at `start` seconds. `pan` runs from -1 (left) to 1 (right), and may move with time. */
  add(input, start = 0, level = 1, pan = 0) {
    const from = Math.round(start * RATE);
    // A part still ringing when its samples run out would end in a click: its last 15 ms fade.
    const fade = samples(0.015);
    for (let i = 0; i < input.length && from + i < this.left.length; i++) {
      if (from + i < 0) continue;
      const x = input[i] * level * Math.min(1, (input.length - i) / fade);
      const angle = ((Math.max(-1, Math.min(1, at(pan, i / RATE))) + 1) * Math.PI) / 4;
      this.left[from + i] += x * Math.cos(angle) * Math.SQRT2;
      this.right[from + i] += x * Math.sin(angle) * Math.SQRT2;
    }
    return this;
  }

  /** A short, soft room around everything laid in so far. */
  room(amount, seconds = 0.35, damp = 3800) {
    const wet = [this.left, this.right].map((input, side) => {
      const out = new Float64Array(input.length);
      for (const ms of [23.1, 29.7, 35.3, 41.9]) {
        const delay = Math.round(((ms + side * 0.9) / 1000) * RATE);
        const feedback = 0.001 ** (delay / RATE / seconds);
        const smooth = 1 - Math.exp((-TAU * damp) / RATE);
        const line_ = new Float64Array(input.length);
        let low = 0;
        for (let i = 0; i < input.length; i++) {
          const back = i >= delay ? line_[i - delay] : 0;
          low += smooth * (back - low);
          line_[i] = input[i] + low * feedback;
          out[i] += back * 0.25;
        }
      }
      return out;
    });
    for (let i = 0; i < this.left.length; i++) {
      this.left[i] += wet[0][i] * amount;
      this.right[i] += wet[1][i] * amount;
    }
    return this;
  }

  /** Sets the loudest moment to `level` dB (`loudness`), keeps peaks under -1 dB and fades the last bit to silence. */
  finish(level) {
    for (const side of [this.left, this.right]) {
      side.set(filter(side, "high", 35, 0.7));
      const fade = Math.min(side.length, samples(0.03));
      for (let i = 0; i < fade; i++) side[side.length - 1 - i] *= i / fade;
    }
    const scale = 10 ** ((level - loudness(this.left, this.right)) / 20);
    for (const side of [this.left, this.right]) {
      for (let i = 0; i < side.length; i++) {
        const x = side[i] * scale;
        // Straight up to 0.6, then bending over: nothing passes 0.89 (-1 dB).
        side[i] = Math.abs(x) <= 0.6 ? x : Math.sign(x) * (0.6 + 0.29 * Math.tanh((Math.abs(x) - 0.6) / 0.29));
      }
    }
    return this;
  }
}

/** The level in dB of the loudest 50 ms, with the deep bass the ear barely hears turned down. */
export function loudness(left, right) {
  const window = samples(0.05);
  const [l, r] = [left, right].map((side) => filter(side, "high", 150, 0.7));
  let power = 0;
  let most = 1e-12;
  for (let i = 0; i < l.length; i++) {
    power += l[i] ** 2 + r[i] ** 2;
    if (i >= window) power -= l[i - window] ** 2 + r[i - window] ** 2;
    most = Math.max(most, power / (2 * window));
  }
  return 10 * Math.log10(most);
}

/** 16-bit WAV bytes. */
export function wav({ left, right }) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + left.length * 4, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32_767), 44 + i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32_767), 46 + i * 4);
  }
  return data;
}
