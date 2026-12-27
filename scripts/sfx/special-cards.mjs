/**
 * The sounds of the special cards' and campaigns' animations (#659): extra decks, weather, Deadpool's games, team-ups
 * and what each campaign box does of its own. Written as `table-animations.mjs` is, one sound to a moment.
 */
import { fwup, shimmer, slap, thud, whoosh } from "./parts.mjs";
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

/** Metal struck: partials that never line up into a note. */
const clank = (hz, decay) =>
  struck(decay * 5, [
    [hz, 0.5, decay],
    [hz * 1.51, 0.4, decay * 0.8],
    [hz * 2.27, 0.35, decay * 0.6],
    [hz * 3.43, 0.25, decay * 0.4],
    [hz * 5.1, 0.15, decay * 0.25],
  ]);

/** Brass-like notes held together: stacked harmonics that open up, then soften. */
const brass = (seconds, notes, bright = 2400) =>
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
const scatter = (seconds, seed, density, hz, most = 90) => {
  const next = random(seed);
  let spark = 0;
  const hiss = filter(white(seconds, seed + 1), "band", hz, 1.4);
  return hiss.map((x, i) => {
    const t = i / 44_100;
    if (Math.abs(next()) < (density(t) * most) / 44_100) spark = 0.4 + Math.abs(next()) * 0.6;
    spark *= 0.9965;
    return x * spark;
  });
};

const leftToRight = (seconds) =>
  line([
    [0, -0.8],
    [seconds, 0.8],
  ]);

export const SPECIAL_RECIPES = {
  // Shared by many cards
  "card-lands": {
    level: -21,
    hit: 0.03,
    files: 2,
    make: (seed) =>
      new Mix(0.42)
        .add(fwup(seed, { peak: 0.03, fall: 0.045, air: 4000 + (seed % 3) * 250, puff: 1.6, body: 420 }))
        .add(thud(0.25, seed + 1, { from: 110, to: 60, decay: 0.045, grit: 0.3, dull: 450 }), 0.022, 0.1)
        .room(0.2, 0.25, 2600),
  },
  "word-stamp": {
    level: -18,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.6)
        .add(slap(seed, { bright: 1800, body: 220, weight: 1, decay: 0.026 }), 0.01, 1)
        .add(thud(0.35, seed + 1, { from: 230, to: 82, decay: 0.07, grit: 1, dull: 1600 }), 0.01, 0.9)
        .add(shape(brass(0.4, [196, 294], 2600), pluck(0.004, 0.07)), 0.01, 0.35)
        .room(0.35, 0.35, 2800),
  },
  triumph: {
    level: -20,
    hit: 0.16,
    make: (seed) =>
      new Mix(1.3)
        .add(shape(brass(0.3, [392, 494]), pluck(0.012, 0.07)), 0, 0.45)
        .add(shape(brass(0.95, [392, 587, 784], 3000), pluck(0.016, 0.23)), 0.14, 0.6)
        .add(shimmer(0.9, [1175, 1568, 2349], { step: 0.04, decay: 0.16 }), 0.16, 0.1)
        .add(thud(0.4, seed, { from: 140, to: 65, decay: 0.09, dull: 700 }), 0.14, 0.35)
        .room(0.45, 0.6, 3600),
  },

  // Heroes with extra decks
  "ninja-blade": {
    level: -22,
    hit: 0.09,
    make: (seed) =>
      new Mix(0.9)
        .add(whoosh(0.2, 0.08, seed, { low: 1200, high: 5200, q: 1.6 }), 0, 0.9, leftToRight(0.2))
        .add(
          struck(0.8, [
            [2140, 0.4, 0.16],
            [3370, 0.35, 0.13],
            [4890, 0.22, 0.09],
            [6420, 0.12, 0.05],
          ]),
          0.07,
          0.22,
        )
        .room(0.35, 0.45, 5000),
  },
  "weather-sun": {
    level: -23,
    hit: 0.5,
    make: (seed) =>
      new Mix(1.7)
        .add(
          shape(
            sum(...[294, 440, 587, 740].map((hz, i) => gain(tone(1.35, hz), 1 / (1 + i * 0.4)))),
            line([
              [0, 0],
              [0.5, 1],
              [1.35, 0],
            ]),
          ),
          0,
          0.2,
        )
        .add(shimmer(1.2, [1175, 1480, 1760, 2349], { step: 0.11, attack: 0.03, decay: 0.2 }), 0.2, 0.12)
        .add(whoosh(1.3, 0.5, seed, { low: 500, high: 2200 }), 0, 0.3)
        .room(0.6, 0.8, 4500),
  },
  "weather-wind": {
    level: -21,
    hit: 0.55,
    make(seed) {
      // Two gusts, with a whistle riding the bigger one.
      const howl = filter(
        pink(1.35, seed + 5),
        "band",
        glide([
          [0, 480],
          [0.55, 1150],
          [0.85, 760],
          [1.35, 520],
        ]),
        14,
      );
      const swell = line([
        [0, 0],
        [0.55, 1],
        [1.35, 0],
      ]);
      return new Mix(1.6)
        .add(whoosh(1.3, 0.55, seed, { low: 200, high: 1700 }), 0, 1, leftToRight(1.2))
        .add(whoosh(0.75, 0.3, seed + 2, { low: 300, high: 2300 }), 0.6, 0.5, leftToRight(0.7))
        .add(shape(howl, swell), 0, 1.6, leftToRight(1.3))
        .room(0.4, 0.5, 3000);
    },
  },
  "weather-thunder": {
    level: -23,
    hit: 0.6,
    make: (seed) =>
      new Mix(1.6)
        .add(
          shape(
            filter(pink(1.4, seed), "low", 210, 0.8),
            (t) =>
              line([
                [0, 0],
                [0.5, 1],
                [1.4, 0],
              ])(t) *
              (0.7 + 0.3 * Math.sin(Math.PI * 2 * 6.3 * t)),
          ),
          0,
          4,
        )
        .add(
          scatter(
            1.4,
            seed + 1,
            line([
              [0, 0],
              [0.4, 1],
              [1.4, 0],
            ]),
            4200,
            220,
          ),
          0,
          0.7,
        )
        .room(0.4, 0.6, 2600),
  },
  lightning: {
    level: -15,
    hit: 0.04,
    make: (seed) =>
      new Mix(1.3)
        .add(shape(white(0.3, seed), pluck(0.001, 0.018)), 0.005, 0.9)
        .add(
          scatter(
            0.4,
            seed + 1,
            line([
              [0, 1],
              [0.35, 0],
            ]),
            3000,
            400,
          ),
          0.01,
          1.4,
        )
        .add(
          shape(
            filter(
              pink(1.2, seed + 2),
              "low",
              glide([
                [0, 2600],
                [0.25, 500],
                [1.2, 130],
              ]),
            ),
            pluck(0.004, 0.24),
          ),
          0.02,
          2.2,
        )
        .add(thud(0.7, seed + 3, { from: 150, to: 40, decay: 0.17, grit: 1 }), 0.02, 0.8)
        .room(0.5, 0.9, 2200),
  },
  "weather-blizzard": {
    level: -22,
    hit: 0.5,
    make(seed) {
      const ice = line([
        [0, 0],
        [0.4, 1],
        [1.35, 0],
      ]);
      return new Mix(1.7)
        .add(whoosh(1.3, 0.5, seed, { low: 900, high: 3800, q: 0.9 }), 0, 0.9, leftToRight(1.3))
        .add(scatter(1.4, seed + 1, ice, 6200, 130), 0, 0.9)
        .add(shimmer(1.2, [1865, 2217, 2794, 3322], { step: 0.13, attack: 0.004, decay: 0.12 }), 0.15, 0.09)
        .room(0.55, 0.8, 6000);
    },
  },

  // Deadpool's games
  "line-pop": {
    level: -23,
    hit: 0.02,
    files: 3,
    // Three notes of one chord, so any order of the takes sounds right.
    make(seed) {
      const hz = [523, 659, 784][Math.round((seed - 1000) / 97) % 3];
      return new Mix(0.35)
        .add(
          shape(
            tone(
              0.25,
              glide([
                [0, hz * 0.6],
                [0.03, hz],
              ]),
            ),
            pluck(0.004, 0.05),
          ),
          0,
          0.6,
        )
        .add(slap(seed, { bright: 2700, body: 300, weight: 0.5, decay: 0.009 }), 0, 0.4)
        .room(0.25, 0.25);
    },
  },

  // Team-ups, captured allies and Infinity Stones
  "team-up": {
    level: -16,
    hit: 0.03,
    make: (seed) =>
      new Mix(1.3)
        .add(thud(0.6, seed, { from: 180, to: 52, decay: 0.14, grit: 1, dull: 1500 }), 0.01, 1)
        .add(slap(seed + 1, { bright: 2200, body: 210, weight: 1, decay: 0.025 }), 0.01, 0.7)
        .add(shape(brass(1, [294, 440, 587], 3200), pluck(0.01, 0.2)), 0.01, 0.6)
        .room(0.45, 0.6, 3200),
  },
  "ally-captured": {
    level: -19,
    hit: 0.03,
    make(seed) {
      const mix = new Mix(0.95)
        .add(fwup(seed, { peak: 0.03, fall: 0.045, air: 3800, puff: 1.6, body: 400 }), 0, 0.9)
        .add(thud(0.4, seed + 1, { from: 140, to: 55, decay: 0.09, dull: 700 }), 0.01, 0.6)
        .add(clank(620, 0.07), 0.015, 0.45);
      // The chain settles.
      [0.12, 0.17, 0.235, 0.29, 0.36].forEach((t, i) =>
        mix.add(clank(1150 + ((i * 7) % 5) * 130, 0.022), t, 0.2 - i * 0.03),
      );
      return mix.room(0.35, 0.45, 3000);
    },
  },
  "stone-glow": {
    level: -24,
    hit: 0.7,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.7, 1],
        [1.15, 0],
      ]);
      const voices = [220, 330, 554, 831, 1245].map((hz, i) =>
        gain(
          tone(1.15, (t) => hz * (1 + 0.006 * Math.sin(Math.PI * 2 * (5 + i) * t))),
          1 / (1 + i * 0.45),
        ),
      );
      return new Mix(1.45)
        .add(shape(sum(...voices), swell), 0, 0.22)
        .add(whoosh(1.15, 0.7, seed, { low: 600, high: 2800, q: 2 }), 0, 0.35)
        .room(0.6, 0.8, 5000);
    },
  },
  "stone-set": {
    level: -16,
    hit: 0.03,
    make: (seed) =>
      new Mix(1.6)
        .add(thud(0.8, seed, { from: 160, to: 41, decay: 0.2, grit: 0.8, dull: 1100 }), 0.01, 1.1)
        .add(clank(480, 0.09), 0.01, 0.45)
        .add(shimmer(1.3, [440, 659, 1109, 1661], { step: 0.02, attack: 0.004, decay: 0.3 }), 0.02, 0.18)
        .room(0.6, 0.9, 4000),
  },

  // Galaxy's Most Wanted
  "ship-swoop": {
    level: -19,
    hit: 0.42,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.42, 1],
        [0.8, 0],
      ]);
      // The engine's note falls as it passes.
      const pass = glide([
        [0, 230],
        [0.36, 215],
        [0.52, 140],
        [0.8, 120],
      ]);
      const engine = drive(
        sum(
          tone(0.8, pass),
          gain(
            tone(0.8, (t) => pass(t) * 1.51),
            0.7,
          ),
          gain(
            tone(0.8, (t) => pass(t) * 2.98),
            0.4,
          ),
        ),
        2,
      );
      return new Mix(1.05)
        .add(shape(filter(engine, "low", 1400), swell), 0, 0.35, leftToRight(0.8))
        .add(whoosh(0.8, 0.42, seed, { low: 300, high: 2600 }), 0, 1.1, leftToRight(0.8))
        .room(0.3, 0.4, 3000);
    },
  },
  "ship-blast": {
    level: -14,
    hit: 0.04,
    make: (seed) =>
      new Mix(1.3)
        .add(
          shape(
            tone(
              0.2,
              glide([
                [0, 2100],
                [0.12, 260],
              ]),
            ),
            pluck(0.002, 0.04),
          ),
          0,
          0.35,
        )
        .add(thud(0.9, seed, { from: 190, to: 38, decay: 0.2, grit: 1.2, dull: 1700 }), 0.02, 1.3)
        .add(
          shape(
            filter(
              pink(1, seed + 1),
              "low",
              glide([
                [0, 3200],
                [0.5, 320],
              ]),
            ),
            pluck(0.003, 0.17),
          ),
          0.02,
          1.8,
        )
        .add(
          scatter(
            0.8,
            seed + 2,
            line([
              [0, 1],
              [0.8, 0],
            ]),
            2600,
            90,
          ),
          0.08,
          0.6,
        )
        .room(0.45, 0.7, 2600),
  },

  // The other campaigns
  "spell-tick": {
    level: -25,
    hit: 0.02,
    files: 2,
    make: (seed) =>
      new Mix(0.4)
        .add(slap(seed, { bright: 3000, body: 420, weight: 0.6, decay: 0.006 }), 0.01, 0.8)
        .add(
          struck(0.3, [
            [seed % 2 ? 622 : 554, 0.5, 0.05],
            [seed % 2 ? 1720 : 1530, 0.25, 0.03],
          ]),
          0.01,
          0.4,
        )
        .room(0.4, 0.4, 3000),
  },
  "spell-goes-off": {
    level: -16,
    hit: 0.1,
    make: (seed) =>
      new Mix(1.4)
        .add(whoosh(0.16, 0.1, seed, { low: 500, high: 4200, tail: 0.04 }), 0, 0.8)
        .add(thud(0.7, seed + 1, { from: 200, to: 44, decay: 0.17, grit: 1, dull: 1400 }), 0.09, 1.1)
        .add(
          shape(
            filter(
              sum(tone(1.1, 185), tone(1.1, 196), tone(1.1, 277), gain(tone(1.1, 392), 0.6)),
              "low",
              glide([
                [0, 3000],
                [0.8, 350],
              ]),
            ),
            pluck(0.008, 0.24),
          ),
          0.09,
          0.35,
        )
        .room(0.55, 0.8, 2800),
  },
  "glider-flight": {
    level: -20,
    hit: 0.45,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.45, 1],
        [0.82, 0],
      ]);
      const whine = glide([
        [0, 640],
        [0.4, 720],
        [0.56, 470],
        [0.82, 410],
      ]);
      const jet = sum(
        tone(0.82, whine),
        gain(
          tone(0.82, (t) => whine(t) * 1.008),
          0.8,
        ),
        gain(
          tone(0.82, (t) => whine(t) * 2.02),
          0.3,
        ),
      );
      return new Mix(1.05)
        .add(shape(jet, swell), 0, 0.14, leftToRight(0.82))
        .add(whoosh(0.82, 0.45, seed, { low: 450, high: 3600 }), 0, 1.1, leftToRight(0.82))
        .room(0.3, 0.4, 3400);
    },
  },
  "bell-rings": {
    level: -17,
    hit: 0.04,
    make: (seed) =>
      new Mix(2.6)
        .add(slap(seed, { bright: 1900, body: 240, weight: 0.6, decay: 0.014 }), 0.01, 0.5)
        .add(
          // A bell's partials: hum, prime, minor third, fifth, octave and above.
          struck(2.5, [
            [110, 0.4, 0.75],
            [220, 0.5, 0.6],
            [261.6, 0.42, 0.5],
            [330, 0.25, 0.4],
            [440, 0.45, 0.38],
            [663, 0.2, 0.22],
            [884, 0.16, 0.16],
            [1190, 0.1, 0.09],
          ]),
          0.01,
          0.6,
        )
        .room(0.5, 1.1, 3000),
  },
  "lock-off": {
    level: -21,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.6)
        .add(clank(880, 0.03), 0.01, 0.6)
        .add(slap(seed, { bright: 3000, body: 260, weight: 0.7, decay: 0.01 }), 0.01, 0.7)
        .add(clank(640, 0.05), 0.09, 0.5)
        .add(slap(seed + 1, { bright: 2000, body: 190, weight: 0.8, decay: 0.016 }), 0.09, 0.6)
        .room(0.35, 0.4, 3400),
  },
  "cell-opens": {
    level: -20,
    hit: 0.62,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.12, 0.7],
        [0.5, 1],
        [0.62, 0],
      ]);
      // Bars rolling back on a track, then meeting the stop.
      const roll = shape(
        filter(pink(0.62, seed), "low", 700),
        (t) => swell(t) * (0.7 + 0.3 * Math.sin(Math.PI * 2 * 21 * t)),
      );
      return new Mix(1.3)
        .add(roll, 0, 1.6)
        .add(shape(filter(white(0.62, seed + 1), "band", 2300, 5), swell), 0, 0.16)
        .add(clank(330, 0.13), 0.61, 0.7)
        .add(thud(0.5, seed + 2, { from: 130, to: 50, decay: 0.11, dull: 900 }), 0.61, 0.9)
        .room(0.45, 0.7, 2800);
    },
  },
  "rooftop-climb": {
    level: -22,
    hit: 0.32,
    make: (seed) =>
      new Mix(0.95)
        .add(whoosh(0.46, 0.34, seed, { low: 240, high: 3200, tail: 0.12 }), 0, 1)
        .add(slap(seed + 1, { bright: 2000, body: 180, weight: 0.8, decay: 0.018 }), 0.42, 0.45)
        .add(whoosh(0.5, 0.15, seed + 2, { low: 700, high: 1700 }), 0.4, 0.3)
        .room(0.35, 0.45, 3400),
  },
  "wheel-spin": {
    level: -22,
    hit: 0.1,
    make(seed) {
      const mix = new Mix(1.3).add(whoosh(0.7, 0.15, seed, { low: 300, high: 1700 }), 0, 0.4);
      // The pegs click past, slowing to a stop at 1.1 s.
      const pegs = 22;
      for (let i = 0; i < pegs; i++) {
        const t = 1.1 * (1 - Math.sqrt(1 - i / (pegs - 1)));
        mix.add(
          slap(seed + i, { bright: 3100 - i * 40, body: 340, weight: 0.5, decay: 0.007 }),
          t,
          0.6 + (i / pegs) * 0.4,
        );
      }
      return mix.room(0.25, 0.25, 3400);
    },
  },
  enthralled: {
    level: -22,
    hit: 0.42,
    make(seed) {
      const swell = line([
        [0, 0],
        [0.42, 1],
        [1.25, 0],
      ]);
      const sway = (hz, by) => (t) => hz * (1 + by * Math.sin(Math.PI * 2 * 3.1 * t));
      return new Mix(1.6)
        .add(shape(tone(1.25, sway(349, 0.025)), swell), 0, 0.2, leftToRight(1.25))
        .add(shape(tone(1.25, sway(523, -0.02)), swell), 0, 0.14, (t) => -leftToRight(1.25)(t))
        .add(shape(tone(1.25, sway(659, 0.03)), swell), 0, 0.09)
        .add(shimmer(0.9, [1397, 1319, 1047], { step: 0.12, attack: 0.02, decay: 0.16 }), 0.3, 0.09)
        .add(whoosh(1.25, 0.42, seed, { low: 700, high: 2300, q: 2.4 }), 0, 0.35)
        .room(0.7, 0.9, 4200);
    },
  },
};
