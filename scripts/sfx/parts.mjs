/** The pieces the sound recipes are built from: air, card stock, taps, thuds and chimes, over `synth.mjs`. */
import { drive, filter, gain, glide, line, pink, pluck, random, shape, struck, sum, tone, white } from "./synth.mjs";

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

/** Card stock sliding: a hiss broken into tiny grains. */
export const slide = (seconds, seed, hz = 3600) => {
  const next = random(seed);
  let grain = 0;
  const rough = Float64Array.from({ length: Math.round(seconds * 44_100) }, () => {
    if (next() > 0.965) grain = 0.5 + Math.abs(next()) * 0.5;
    grain *= 0.992;
    return grain;
  });
  const hiss = filter(white(seconds, seed + 7), "band", hz, 0.9);
  return hiss.map((x, i) => x * (0.25 + rough[i]) * Math.sin((Math.PI * i) / rough.length) ** 0.7);
};

/** A card's edge or face meeting something: a dry tick with a little of the table under it. */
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

/** A card turned over: the lift, then the snap at `snap` seconds. */
export const flip = (mix, seed, snap, bright = 2900) =>
  mix
    .add(slide(snap, seed, 2600), 0, 0.55)
    .add(whoosh(snap + 0.08, snap * 0.8, seed + 20, { low: 500, high: 1900 }), 0, 0.5)
    .add(slap(seed + 40, { bright, body: 190, weight: 0.75, decay: 0.016 }), snap, 1.1);
