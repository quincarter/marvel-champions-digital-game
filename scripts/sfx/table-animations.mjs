/**
 * The table animations' sounds (#659), each a recipe over `synth.mjs`. A sound belongs to one moment, a movement
 * starting or something landing, so an animation whose timing changes, or that is skipped, still sounds right. `hit` is
 * the second its strongest point falls on. `files` is how many takes to make of a sound that repeats often.
 */
import {
  Mix,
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

// ---- building blocks

/** Air moving past: pink noise through a band that sweeps up and back, loudest at `peak` seconds. */
const whoosh = (seconds, peak, seed, { low = 300, high = 2600, q = 1.1, tail = seconds - peak } = {}) => {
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
const slide = (seconds, seed, hz = 3600) => {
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
const slap = (seed, { bright = 3200, body = 210, weight = 0.5, decay = 0.012 } = {}) =>
  sum(
    shape(filter(white(0.12, seed), "band", bright, 0.7), pluck(0.0006, decay)),
    gain(shape(filter(pink(0.12, seed + 3), "low", body * 5, 0.8), pluck(0.001, decay * 1.8)), weight * 2.2),
    struck(0.12, [
      [body, weight * 0.5, 0.022],
      [body * 1.72, weight * 0.22, 0.014],
    ]),
  );

/** Weight landing: a falling low tone under a burst of dull noise. */
const thud = (seconds, seed, { from = 130, to = 46, decay = 0.13, grit = 0.6, dull = 900 } = {}) =>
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
const shimmer = (seconds, notes, { step = 0.03, attack = 0.012, decay = 0.25 } = {}) =>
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
const flip = (mix, seed, snap, bright = 2900) =>
  mix
    .add(slide(snap, seed, 2600), 0, 0.55)
    .add(whoosh(snap + 0.08, snap * 0.8, seed + 20, { low: 500, high: 1900 }), 0, 0.5)
    .add(slap(seed + 40, { bright, body: 190, weight: 0.75, decay: 0.016 }), snap, 1.1);

// ---- the sounds

export const RECIPES = {
  // Setup
  "mat-roll": {
    level: -21,
    hit: 1.08,
    make(seed) {
      const turn = (t) => Math.sin(Math.PI * 2 * (6 * t + 3.6 * t * t));
      const swell = line([
        [0, 0],
        [0.3, 0.7],
        [0.72, 1],
        [1.04, 0.45],
        [1.14, 0],
      ]);
      const pitch = glide([
        [0, 380],
        [0.66, 900],
        [1.14, 500],
      ]);
      const roll = shape(filter(pink(1.2, seed), "low", pitch, 0.9), (t) => swell(t) * (0.62 + 0.38 * turn(t)));
      const cloth = shape(filter(white(1.2, seed + 1), "band", 1700, 0.6), (t) => swell(t) * (0.6 + 0.4 * turn(t)));
      return new Mix(1.45)
        .add(roll, 0, 2.4)
        .add(cloth, 0, 0.13)
        .add(thud(0.35, seed + 2, { from: 120, to: 62, decay: 0.07, grit: 1, dull: 700 }), 1.08, 0.75)
        .add(slap(seed + 3, { bright: 1500, body: 150, weight: 0.8, decay: 0.03 }), 1.085, 0.5)
        .room(0.35, 0.3, 2500);
    },
  },
  "sides-slide-in": {
    level: -18,
    hit: 0.5,
    make(seed) {
      const from = (side) =>
        line([
          [0, side * 0.9],
          [0.48, side * 0.35],
        ]);
      return new Mix(1.15)
        .add(whoosh(0.56, 0.42, seed, { low: 260, high: 2400 }), 0, 0.9, from(-1))
        .add(whoosh(0.56, 0.44, seed + 2, { low: 170, high: 1500 }), 0, 1, from(1))
        .add(thud(0.6, seed + 3, { from: 135, to: 46, decay: 0.15 }), 0.5, 1)
        .add(slap(seed + 4, { bright: 2200, body: 170, weight: 0.8, decay: 0.02 }), 0.5, 0.5)
        .room(0.4, 0.45, 3000);
    },
  },
  "layout-switch": {
    level: -25,
    hit: 0.16,
    make: (seed) =>
      new Mix(0.55)
        .add(whoosh(0.42, 0.16, seed, { low: 500, high: 2100 }), 0, 1)
        .add(slide(0.2, seed + 1, 2400), 0.04, 0.3)
        .room(0.3, 0.3),
  },
  "card-held-up": {
    level: -25,
    hit: 0.13,
    make: (seed) =>
      new Mix(0.45)
        .add(slide(0.1, seed, 3000), 0, 0.45)
        .add(whoosh(0.34, 0.13, seed + 1, { low: 600, high: 2900 }), 0, 1)
        .room(0.25, 0.25),
  },
  "card-slams": {
    level: -17,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.65)
        .add(slap(seed, { bright: 2300, body: 180, weight: 1, decay: 0.022 }), 0.02, 1)
        .add(thud(0.45, seed + 1, { from: 160, to: 54, decay: 0.1, grit: 0.8, dull: 1200 }), 0.02, 0.9)
        .room(0.35, 0.35, 2800),
  },
  "card-dealt": {
    level: -28,
    hit: 0.05,
    files: 3,
    make: (seed) =>
      new Mix(0.2)
        .add(slide(0.07, seed, 3300 + (seed % 5) * 260), 0, 0.6)
        .add(slap(seed + 1, { bright: 2700 + (seed % 7) * 180, body: 200 + (seed % 3) * 18 }), 0.05)
        .room(0.18, 0.15),
  },
  "encounter-dealt": {
    level: -26,
    hit: 0.06,
    files: 2,
    make: (seed) =>
      new Mix(0.34)
        .add(slide(0.08, seed, 2200), 0, 0.5)
        .add(slap(seed + 1, { bright: 1700 + (seed % 3) * 120, body: 135, weight: 1, decay: 0.018 }), 0.05)
        .add(thud(0.22, seed + 2, { from: 110, to: 62, decay: 0.05, grit: 0.4, dull: 500 }), 0.05, 0.4)
        .room(0.3, 0.3, 2000),
  },
  "token-lands": {
    level: -21,
    hit: 0.02,
    make(seed) {
      const chip = [
        [1180, 0.5, 0.05],
        [1930, 0.35, 0.035],
        [3120, 0.22, 0.02],
        [420, 0.4, 0.03],
      ];
      const mix = new Mix(0.55)
        .add(struck(0.3, chip), 0.01, 0.75)
        .add(slap(seed + 2, { bright: 2600, body: 170, weight: 1, decay: 0.012 }), 0.01, 0.9);
      // It rocks to a stop.
      const rocking = chip.map(([hz, level, decay]) => [hz * 1.04, level, decay * 0.5]);
      [0.11, 0.18, 0.23, 0.265].forEach((t, i) => mix.add(struck(0.12, rocking), t, 0.26 - i * 0.055));
      return mix.room(0.3, 0.3);
    },
  },

  // A turn
  "card-spent": {
    level: -27,
    hit: 0.02,
    files: 2,
    make: (seed) =>
      new Mix(0.32)
        .add(slap(seed, { bright: 3600, body: 260, weight: 0.3, decay: 0.008 }), 0.02, 0.8)
        .add(slide(0.13, seed + 1, 3900), 0.02, 0.6)
        .add(
          shape(
            tone(
              0.2,
              glide([
                [0, 740 + (seed % 2) * 90],
                [0.09, 1110 + (seed % 2) * 130],
              ]),
            ),
            pluck(0.008, 0.045),
          ),
          0.03,
          0.16,
        )
        .room(0.2, 0.2),
  },
  "event-rise": {
    level: -25,
    hit: 0.28,
    make: (seed) =>
      new Mix(0.75)
        .add(slide(0.12, seed, 3000), 0, 0.5)
        .add(whoosh(0.4, 0.24, seed + 1, { low: 600, high: 3000 }), 0, 0.75)
        .add(shimmer(0.6, [587, 880, 1175], { step: 0.05, decay: 0.12 }), 0.1, 0.1)
        .room(0.35, 0.4),
  },
  lunge: {
    level: -21,
    hit: 0.4,
    files: 2,
    make: (seed) =>
      new Mix(0.56)
        .add(slide(0.16, seed, 2400), 0.02, 0.35)
        .add(whoosh(0.5, 0.375, seed + 1, { low: 260, high: 2500 + (seed % 3) * 200, tail: 0.1 }), 0, 1.1)
        .room(0.15, 0.2),
  },
  "event-strike": {
    level: -16,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.7)
        .add(slap(seed + 2, { bright: 2100, body: 240, weight: 1, decay: 0.03 }), 0.02, 0.9)
        .add(thud(0.45, seed + 1, { from: 210, to: 58, decay: 0.1, grit: 1, dull: 1700 }), 0.02, 1)
        .add(shimmer(0.5, [880, 1320, 1760], { step: 0.012, attack: 0.004, decay: 0.09 }), 0.03, 0.08)
        .room(0.35, 0.4),
  },
  "card-discarded": {
    level: -28,
    hit: 0.07,
    files: 2,
    make: (seed) =>
      new Mix(0.24)
        .add(slide(0.09, seed, 2300), 0, 0.5)
        .add(slap(seed + 1, { bright: 1900 + (seed % 3) * 150, body: 165, weight: 0.85, decay: 0.016 }), 0.07)
        .room(0.15, 0.15, 2600),
  },

  // The villain phase
  "phase-banner": {
    level: -19,
    hit: 0.24,
    make: (seed) =>
      new Mix(1.2)
        .add(
          whoosh(0.36, 0.22, seed, { low: 220, high: 1900 }),
          0,
          1,
          line([
            [0, -0.7],
            [0.24, 0],
          ]),
        )
        .add(thud(0.7, seed + 1, { from: 120, to: 49, decay: 0.18, dull: 800 }), 0.24, 0.9)
        .add(
          shape(filter(sum(tone(0.9, 98), tone(0.9, 146.8), gain(tone(0.9, 196), 0.6)), "low", 900), pluck(0.01, 0.2)),
          0.24,
          0.3,
        )
        .room(0.45, 0.6, 2200),
  },
  "villain-panel": {
    level: -21,
    hit: 0.46,
    make: (seed) =>
      new Mix(1)
        .add(
          whoosh(0.52, 0.38, seed, { low: 140, high: 1000 }),
          0,
          1.2,
          line([
            [0, 0.8],
            [0.45, 0.35],
          ]),
        )
        .add(thud(0.45, seed + 1, { from: 105, to: 50, decay: 0.11, dull: 600 }), 0.46, 0.8, 0.35)
        .room(0.35, 0.4, 1800),
  },
  "threat-added": {
    level: -22,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.8)
        .add(slap(seed, { bright: 1300, body: 150, weight: 1, decay: 0.012 }), 0.01, 0.7)
        .add(
          shape(
            filter(sum(tone(0.6, 116.5), tone(0.6, 123.5), gain(tone(0.6, 233), 0.7)), "low", 800),
            pluck(0.006, 0.13),
          ),
          0.01,
          0.5,
        )
        .room(0.4, 0.5, 2000),
  },
  "card-flipped": {
    level: -24,
    hit: 0.12,
    files: 2,
    make: (seed) => flip(new Mix(0.4), seed, 0.12, 3100).room(0.25, 0.25, 2800),
  },
  "encounter-reveal": {
    level: -20,
    hit: 0.12,
    make: (seed) =>
      flip(new Mix(1.15), seed, 0.12, 2500)
        .add(thud(0.6, seed + 1, { from: 115, to: 49, decay: 0.16, grit: 0.4, dull: 500 }), 0.125, 0.55)
        .add(
          shape(
            filter(
              sum(tone(0.95, 146.8), tone(0.95, 155.6), gain(tone(0.95, 220), 0.7)),
              "low",
              glide([
                [0, 1500],
                [0.7, 300],
              ]),
            ),
            pluck(0.05, 0.24),
          ),
          0.12,
          0.24,
        )
        .room(0.5, 0.7, 2200),
  },
  "boost-bonus": {
    level: -19,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.8)
        .add(thud(0.4, seed + 1, { from: 180, to: 66, decay: 0.09, grit: 0.8, dull: 1400 }), 0.01, 0.8)
        .add(
          struck(0.6, [
            [466, 0.4, 0.13],
            [698, 0.5, 0.11],
            [1187, 0.3, 0.07],
            [1885, 0.2, 0.045],
          ]),
          0.01,
          0.4,
        )
        .room(0.35, 0.4),
  },
  "villain-strike": {
    level: -14,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.85)
        .add(slap(seed, { bright: 1500, body: 150, weight: 1, decay: 0.035 }), 0.01, 1)
        .add(thud(0.65, seed + 1, { from: 170, to: 42, decay: 0.16, grit: 1.2, dull: 1500 }), 0.01, 1.4)
        .room(0.35, 0.45, 2300),
  },

  // Changing form
  "form-change": {
    level: -21,
    hit: 0.23,
    make: (seed) =>
      new Mix(0.85)
        .add(whoosh(0.4, 0.2, seed, { low: 400, high: 2700 }), 0, 0.9)
        .add(slap(seed + 1, { bright: 2600, body: 190, weight: 0.8, decay: 0.018 }), 0.23, 0.9)
        .add(shimmer(0.6, [392, 587, 784], { step: 0.018, decay: 0.13 }), 0.22, 0.12)
        .room(0.35, 0.45),
  },
  "form-grow": {
    level: -19,
    hit: 0.7,
    make(seed) {
      const swell = line([
        [0, 0.05],
        [0.33, 0.35],
        [0.72, 1],
        [0.8, 0],
      ]);
      const rise = glide([
        [0, 62],
        [0.33, 75],
        [0.76, 185],
      ]);
      const shake = (t) => 0.75 + 0.25 * Math.sin(Math.PI * 2 * 17 * t);
      const growl = filter(
        drive(
          sum(
            tone(0.8, rise),
            gain(
              tone(0.8, (t) => rise(t) * 2.01),
              0.5,
            ),
            gain(
              tone(0.8, (t) => rise(t) * 3),
              0.3,
            ),
          ),
          2.6,
        ),
        "low",
        glide([
          [0, 300],
          [0.75, 1500],
        ]),
      );
      return new Mix(1)
        .add(
          shape(growl, (t) => swell(t) * shake(t)),
          0,
          0.42,
        )
        .add(whoosh(0.8, 0.7, seed, { low: 160, high: 1700, tail: 0.08 }), 0, 0.8)
        .room(0.35, 0.35, 2200);
    },
  },
  "giant-lands": {
    level: -13,
    hit: 0.04,
    make: (seed) =>
      new Mix(1.1)
        .add(thud(0.9, seed + 1, { from: 165, to: 38, decay: 0.24, grit: 1.1, dull: 1300 }), 0.01, 1.5)
        .add(
          shape(
            filter(
              pink(0.7, seed + 2),
              "low",
              glide([
                [0, 1500],
                [0.6, 250],
              ]),
            ),
            pluck(0.004, 0.16),
          ),
          0.02,
          1.5,
        )
        .room(0.45, 0.7, 2200),
  },
  "form-shrink": {
    level: -22,
    hit: 0.4,
    make: (seed) =>
      new Mix(0.8)
        .add(
          shape(
            tone(
              0.58,
              glide([
                [0, 1250],
                [0.2, 620],
                [0.26, 860],
                [0.42, 430],
                [0.56, 210],
              ]),
            ),
            line([
              [0, 0],
              [0.05, 1],
              [0.21, 0.35],
              [0.3, 0.9],
              [0.57, 0],
            ]),
          ),
          0,
          0.22,
        )
        .add(whoosh(0.6, 0.4, seed, { low: 3600, high: 900 }), 0, 0.6)
        .room(0.3, 0.35),
  },
  "form-pop": {
    level: -21,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.4)
        .add(
          shape(
            tone(
              0.14,
              glide([
                [0, 300],
                [0.05, 880],
              ]),
            ),
            pluck(0.004, 0.035),
          ),
          0,
          0.6,
        )
        .add(slap(seed, { bright: 2700, body: 330, weight: 0.8, decay: 0.012 }), 0.01, 0.5)
        .room(0.3, 0.3),
  },
  "form-solid": {
    level: -15,
    hit: 0.03,
    make: (seed) =>
      new Mix(1.05)
        .add(thud(0.8, seed + 1, { from: 190, to: 41, decay: 0.2, grit: 1.2, dull: 1600 }), 0.01, 1.4)
        .add(
          struck(0.9, [
            [212, 0.6, 0.2],
            [447, 0.5, 0.16],
            [733, 0.35, 0.12],
            [1168, 0.25, 0.08],
            [1840, 0.18, 0.05],
          ]),
          0.01,
          0.55,
        )
        .room(0.45, 0.7, 2800),
  },
  "form-phase": {
    level: -23,
    hit: 0.7,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.6, 1],
        [0.85, 0.6],
        [1.4, 0],
      ]);
      const waver = (hz, rate) => (t) => hz * (1 + 0.012 * Math.sin(Math.PI * 2 * rate * t));
      const voices = [293.7, 440, 554.4, 830.6].map((hz, i) =>
        shape(tone(1.45, waver(hz, 4.3 + i * 0.7)), (t) => swell(t) / (1 + i * 0.5)),
      );
      return new Mix(1.75)
        .add(
          voices[0],
          0,
          0.16,
          line([
            [0, -0.6],
            [1.4, 0.6],
          ]),
        )
        .add(
          voices[1],
          0,
          0.16,
          line([
            [0, 0.6],
            [1.4, -0.6],
          ]),
        )
        .add(sum(voices[2], voices[3]), 0.04, 0.1)
        .add(whoosh(1.45, 0.65, seed, { low: 900, high: 2600, q: 2.4 }), 0, 0.4)
        .room(0.8, 1, 5000);
    },
  },
  "form-energy": {
    level: -21,
    hit: 0.3,
    make: (seed) =>
      new Mix(1.45)
        .add(whoosh(1.1, 0.3, seed + 1, { low: 350, high: 3600, tail: 0.75 }), 0, 0.8)
        .add(shimmer(1.2, [440, 659, 880, 1109, 1319], { step: 0.035, attack: 0.05, decay: 0.28 }), 0.1, 0.13)
        .add(shape(filter(tone(0.9, 110), "low", 300), pluck(0.09, 0.22)), 0.08, 0.2)
        .room(0.5, 0.7, 4500),
  },

  // Speech bubbles, and the stacks on phones
  "bubble-pop": {
    level: -27,
    hit: 0.02,
    files: 2,
    make: (seed) =>
      new Mix(0.26)
        .add(
          shape(
            tone(
              0.12,
              glide([
                [0, 380 + (seed % 3) * 45],
                [0.045, 720 + (seed % 3) * 70],
              ]),
            ),
            pluck(0.004, 0.026),
          ),
          0,
          0.7,
        )
        .add(slap(seed, { bright: 2400, body: 300, weight: 0.3, decay: 0.006 }), 0, 0.25)
        .room(0.15, 0.15),
  },
  "stack-fan": {
    level: -28,
    hit: 0.2,
    make(seed) {
      const mix = new Mix(0.42).add(slide(0.26, seed, 3100), 0, 0.35);
      for (let i = 0; i < 5; i++) {
        const edge = slap(seed + i, { bright: 2700 + i * 320, body: 230 + i * 20, weight: 0.3, decay: 0.007 });
        mix.add(edge, 0.04 + i * 0.04, 0.8);
      }
      return mix.room(0.15, 0.15);
    },
  },
  "stack-fold": {
    level: -29,
    hit: 0.14,
    make(seed) {
      const mix = new Mix(0.32).add(slide(0.13, seed, 2700), 0, 0.4);
      for (let i = 0; i < 4; i++) {
        mix.add(
          slap(seed + i, { bright: 3500 - i * 380, body: 250 - i * 20, weight: 0.3, decay: 0.007 }),
          0.02 + i * 0.03,
          0.55,
        );
      }
      return mix.add(slap(seed + 9, { bright: 2000, body: 175, weight: 0.8, decay: 0.014 }), 0.14, 1).room(0.15, 0.15);
    },
  },
};

/** Second versions to choose between while the sounds are being picked. */
export const OPTIONS = {
  "card-dealt": {
    ...RECIPES["card-dealt"],
    make: (seed) =>
      new Mix(0.2)
        .add(slide(0.08, seed, 1900), 0, 0.5)
        .add(slap(seed + 1, { bright: 1500, body: 150 + (seed % 3) * 14, weight: 1, decay: 0.02 }), 0.05)
        .room(0.15, 0.15, 2000),
  },
  lunge: {
    ...RECIPES.lunge,
    level: -19,
    make: (seed) =>
      new Mix(0.56)
        .add(whoosh(0.5, 0.375, seed, { low: 130, high: 1300, tail: 0.1 }), 0, 1.3)
        .add(whoosh(0.3, 0.2, seed + 1, { low: 900, high: 4200, q: 2, tail: 0.06 }), 0.18, 0.35)
        .room(0.15, 0.2),
  },
  "encounter-reveal": {
    ...RECIPES["encounter-reveal"],
    make: (seed) =>
      flip(new Mix(1.1), seed, 0.12, 2700)
        .add(
          shape(
            filter(
              drive(sum(tone(0.8, 98), tone(0.8, 138.6), gain(tone(0.8, 196), 0.6)), 2.2),
              "low",
              glide([
                [0, 2400],
                [0.45, 350],
              ]),
            ),
            pluck(0.006, 0.15),
          ),
          0.125,
          0.55,
        )
        .add(thud(0.5, seed + 1, { from: 160, to: 49, decay: 0.12, grit: 0.9 }), 0.125, 0.7)
        .room(0.4, 0.5, 2600),
  },
  "token-lands": {
    ...RECIPES["token-lands"],
    make: (seed) =>
      new Mix(0.75)
        .add(thud(0.4, seed + 1, { from: 170, to: 80, decay: 0.07, grit: 0.9, dull: 1500 }), 0.01, 0.9)
        .add(slap(seed + 2, { bright: 1700, body: 190, weight: 1, decay: 0.022 }), 0.01, 0.8)
        .add(shimmer(0.55, [523, 784, 1047], { step: 0.045, decay: 0.12 }), 0.06, 0.12)
        .room(0.3, 0.35),
  },
  "form-grow": {
    ...RECIPES["form-grow"],
    make: (seed) =>
      new Mix(1)
        // Three stretches, each bigger than the last.
        .add(whoosh(0.3, 0.2, seed, { low: 200, high: 900 }), 0, 0.6)
        .add(whoosh(0.32, 0.22, seed + 1, { low: 220, high: 1400 }), 0.2, 0.8)
        .add(whoosh(0.36, 0.3, seed + 2, { low: 240, high: 2200, tail: 0.05 }), 0.43, 1)
        .room(0.35, 0.35, 2600),
  },
};
