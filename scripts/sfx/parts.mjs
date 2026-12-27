/** The pieces the sound recipes are built from: air, card stock, taps, thuds and chimes, over `synth.mjs`. */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  RATE,
  drive,
  filter,
  gain,
  glide,
  line,
  pink,
  pluck,
  random,
  shape,
  struck,
  sum,
  tone,
  white,
} from "./synth.mjs";

/** Air moving past: pink noise through a band that sweeps up and back, loudest at `peak` seconds. */
export const whoosh = (seconds, peak, seed, { low = 300, high = 2600, q = 1.1, tail = seconds - peak } = {}) => {
  const swell = line([
    [0, 0],
    [peak * 0.55, 0.22],
    [peak, 1],
    [peak + tail * 0.35, 0.3],
    [peak + tail, 0],
  ]);
  const sweep = glide([
    [0, low],
    [peak, high],
    [peak + tail, low * 1.6],
  ]);
  const body = filter(pink(seconds, seed), "band", sweep, q);
  const air = filter(white(seconds, seed + 1), "band", (t) => sweep(t) * 2.4, 0.9);
  return shape(sum(gain(body, 1.6), gain(air, 0.1)), swell);
};

/** The single cards inside the hand refill's shuffle, each `[from, to]` in seconds of `hand-refill.mp3`. */
const SHUFFLED_CARDS = [
  [0.505, 0.6],
  [0.7, 0.8],
  [0.845, 0.935],
];

/** How much of the shuffle the cuts reach into. */
const SHUFFLE_SECONDS = 0.96;

const shuffle = (() => {
  const file = fileURLToPath(new URL("../../packages/client/src/audio/sfx/hand-refill.mp3", import.meta.url));
  const args = ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(RATE), "-"];
  const { status, stdout, stderr, error } = spawnSync("ffmpeg", args, { maxBuffer: 1e8 });
  if (status !== 0) throw new Error(`${file}: ${error?.message ?? stderr}`);
  const seconds = stdout.length / 4 / RATE;
  if (seconds < SHUFFLE_SECONDS) throw new Error(`${file} is ${seconds} s: the cuts below need new times`);
  return Float64Array.from({ length: stdout.length / 4 }, (_, i) => stdout.readFloatLE(i * 4));
})();

/**
 * One card's soft "fwup", cut from the hand refill's shuffle (the owner's pick, 2026-12-26: card sounds are never
 * clicky). `card` picks which one. `speed` under 1 makes it slower and deeper, as a heavier card would be, and over 1
 * lighter. It is loudest `peak` seconds in; the cut's own start is trimmed or waits to put it there.
 */
export const fwup = (card, { speed = 1, peak = 0.045, low = 16_000 } = {}) => {
  const [from, to] = SHUFFLED_CARDS[card % SHUFFLED_CARDS.length];
  const seconds = (to - from) / speed;
  const read = (t) => {
    const x = (from + t * speed) * RATE;
    const i = Math.floor(x);
    return shuffle[i] + (shuffle[i + 1] - shuffle[i]) * (x - i);
  };
  const cut = shape(
    Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) => read(i / RATE)),
    (t) => Math.min(1, t / 0.02, (seconds - t) / 0.03),
  );
  const window = Math.round(0.02 * RATE);
  let power = 0;
  let most = 0;
  let loudest = 0;
  for (let i = 0; i < cut.length; i++) {
    power += cut[i] ** 2 - (i >= window ? cut[i - window] ** 2 : 0);
    if (power > most) [most, loudest] = [power, i - window / 2];
  }
  // The three cards were not equally loud in the shuffle.
  const even = 0.16 / Math.sqrt(most / window);
  const shift = Math.round(peak * RATE - loudest);
  const placed = Float64Array.from({ length: cut.length + shift }, (_, i) => (cut[i - shift] ?? 0) * even);
  const eased = shift < 0 ? shape(placed, (t) => Math.min(1, t / 0.008)) : placed;
  return low < 16_000 ? filter(eased, "low", low, 0.6) : eased;
};

/** Something small and hard meeting the table: a dry tick with a little of the table under it. Cards use `fwup`. */
export const slap = (seed, { bright = 3200, body = 210, weight = 0.5, decay = 0.012 } = {}) =>
  sum(
    shape(filter(white(0.12, seed), "band", bright, 0.7), pluck(0.0006, decay)),
    gain(shape(filter(pink(0.12, seed + 3), "low", body * 5, 0.8), pluck(0.001, decay * 1.8)), weight * 2.2),
    struck(0.12, [
      [body, weight * 0.5, 0.022],
      [body * 1.72, weight * 0.22, 0.014],
    ]),
  );

/** Weight landing: a falling low tone under a burst of dull noise. */
export const thud = (seconds, seed, { from = 130, to = 46, decay = 0.13, grit = 0.6, dull = 900 } = {}) =>
  drive(
    sum(
      shape(
        tone(
          seconds,
          glide([
            [0, from],
            [0.09, to],
            [seconds, to * 0.9],
          ]),
        ),
        pluck(0.002, decay),
      ),
      gain(shape(filter(pink(seconds, seed), "low", dull, 0.7), pluck(0.001, decay * 0.45)), grit * 3),
    ),
    1.8,
  );

/** A soft glassy chord, its notes arriving one after another. */
export const shimmer = (seconds, notes, { step = 0.03, attack = 0.012, decay = 0.25 } = {}) =>
  sum(
    ...notes.map((hz, i) => {
      const start = i * step;
      const envelope = pluck(attack, decay);
      return shape(
        sum(tone(seconds, hz), gain(tone(seconds, hz * 1.004), 0.7), gain(tone(seconds, hz * 2.756), 0.12)),
        (t) => (t < start ? 0 : envelope(t - start) / (1 + i * 0.25)),
      );
    }),
  );

/** A run of the hand refill's shuffle just as it is, from `from` to `to` seconds, easing in and out. */
export const riffle = (from, to, rise, fall) =>
  shape(shuffle.slice(Math.floor(from * RATE), Math.floor(to * RATE)), (t) =>
    Math.min(1, t / rise, (to - from - t) / fall),
  );

/** A card turned over: one card lifting, then another coming round at `turn` seconds. */
export const flip = (mix, card, turn, speed = 0.9) =>
  mix
    .add(fwup(card + 1, { speed: 1.15, peak: 0.04 }), 0, 0.45)
    .add(fwup(card, { speed, peak: 0.06 }), turn - 0.06, 1.1);

/** Metal struck: partials that never line up into a note. */
export const clank = (hz, decay) =>
  struck(decay * 5, [
    [hz, 0.5, decay],
    [hz * 1.51, 0.4, decay * 0.8],
    [hz * 2.27, 0.35, decay * 0.6],
    [hz * 3.43, 0.25, decay * 0.4],
    [hz * 5.1, 0.15, decay * 0.25],
  ]);

/** Brass-like notes held together: stacked harmonics that open up, then soften. */
export const brass = (seconds, notes, bright = 2400) =>
  filter(
    drive(
      sum(...notes.flatMap((hz) => [1, 2, 3, 4].map((n) => gain(tone(seconds, hz * n * (1 + n * 0.0007)), 0.4 / n)))),
      1.4,
    ),
    "low",
    glide([
      [0, 500],
      [0.06, bright],
      [seconds, 600],
    ]),
  );

/** Short ticks scattered at random, thinning out where `density` (0 to 1, over time) falls: rain, ice or crackle. */
export const scatter = (seconds, seed, density, hz, most = 90) => {
  const next = random(seed);
  let spark = 0;
  const hiss = filter(white(seconds, seed + 1), "band", hz, 1.4);
  return hiss.map((x, i) => {
    const t = i / RATE;
    if (Math.abs(next()) < (density(t) * most) / RATE) spark = 0.4 + Math.abs(next()) * 0.6;
    spark *= 0.9965;
    return x * spark;
  });
};

export const leftToRight = (seconds) =>
  line([
    [0, -0.8],
    [seconds, 0.8],
  ]);

/** A deep drum. */
export const drum = (seed, options = {}) =>
  thud(0.7, seed, { from: 150, to: 58, decay: 0.15, grit: 0.8, dull: 900, ...options });

/** Low noise whose brightness follows `points`, `[seconds, hz]`: thunder, engines, explosions. */
export const rumble = (seconds, seed, points, envelope) =>
  shape(filter(pink(seconds, seed), "low", glide(points)), envelope);
