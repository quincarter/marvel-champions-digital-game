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

/** Card stock flapping in the air: a level that flutters, a little unevenly, `rate` times a second. */
const flutter = (seed, rate, depth) => {
  const turn = Math.abs(random(seed)()) * Math.PI * 2;
  return (t) => 1 - depth * (0.5 + 0.5 * Math.sin(Math.PI * 2 * rate * (t + 0.004 * Math.sin(41 * t)) + turn));
};

/** Card stock sliding: a soft, fluttering hush. */
export const slide = (seconds, seed, hz = 3600) => {
  const flap = flutter(seed + 9, 34, 0.55);
  const hush = sum(
    filter(pink(seconds, seed), "band", hz * 0.45, 0.5),
    gain(filter(white(seconds, seed + 7), "band", hz, 0.6), 0.2),
  );
  return shape(hush, (t) => flap(t) * Math.sin(Math.PI * Math.min(1, t / seconds)) ** 1.3);
};

/**
 * A card moving air as it settles, the soft "fwup" of a shuffle: breath that swells to `peak` seconds, then a puff
 * under it. Nothing in it is struck and nothing rings, so it never clicks. `air` is how bright the breath is, `puff`
 * how much body the end has.
 */
export const fwup = (seed, { peak = 0.045, fall = 0.032, air = 5200, puff = 0.8, body = 520 } = {}) => {
  const seconds = peak + fall * 6;
  const flap = flutter(seed + 5, 46, 0.4);
  const swell = (t) => (t < peak ? Math.sin((Math.PI / 2) * (t / peak)) ** 2 : Math.exp(-(t - peak) / fall));
  const breath = sum(
    filter(
      pink(seconds, seed),
      "band",
      glide([
        [0, air * 0.75],
        [peak, air * 0.4],
        [seconds, air * 0.22],
      ]),
      0.45,
    ),
    gain(filter(white(seconds, seed + 1), "band", air, 0.5), 0.2),
  );
  const under = filter(pink(seconds, seed + 2), "band", body, 0.6);
  const push = (t) => (t < peak ? Math.max(0, 1 - (peak - t) / 0.018) ** 2 : Math.exp(-(t - peak) / (fall * 0.8)));
  return sum(
    shape(breath, (t) => swell(t) * flap(t)),
    gain(shape(under, push), puff),
  );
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

/** A card turned over: the lift, then the fwup as it comes round at `turn` seconds. */
export const flip = (mix, seed, turn, air = 4600) =>
  mix
    .add(slide(turn + 0.03, seed, 3000), 0, 0.5)
    .add(fwup(seed + 40, { peak: 0.06, fall: 0.042, air, puff: 1 }), turn - 0.06, 1.1);
