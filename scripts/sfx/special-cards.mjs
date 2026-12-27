/**
 * The sounds of the special cards' and campaigns' animations (#659): extra decks, weather, Deadpool's games, team-ups
 * and what each campaign box does of its own. Written as `table-animations.mjs` is, one sound to a moment.
 */
import { brass, clank, drum, fwup, leftToRight, rumble, scatter, shimmer, slap, take, thud, whoosh } from "./parts.mjs";
import { Mix, drive, filter, gain, glide, line, pink, pluck, shape, struck, sum, tone, white } from "./synth.mjs";

export const SPECIAL_RECIPES = {
  // Shared by many cards
  "card-lands": {
    level: -23,
    hit: 0.03,
    files: 2,
    make: (seed) =>
      new Mix(0.9)
        .add(fwup(take(seed) + 1, { speed: 0.85, peak: 0.03 }))
        .add(shimmer(0.7, [784, 1175, 1568], { step: 0.05, decay: 0.13 }), 0.03, 0.1)
        .room(0.35, 0.45),
  },
  "word-stamp": {
    level: -18,
    hit: 0.03,
    make: (seed) =>
      new Mix(0.75)
        .add(drum(seed, { from: 200, to: 66, decay: 0.12, grit: 1, dull: 1300 }), 0.01, 1)
        .add(fwup(2, { speed: 0.75, peak: 0.03 }), 0, 0.7)
        .room(0.4, 0.45, 2400),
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
    hit: 0.02,
    make(seed) {
      const mix = new Mix(1.6);
      // Three cracks close together, then the roll.
      for (const [i, [start, level]] of [
        [0.005, 2],
        [0.075, 1.2],
        [0.13, 1.6],
      ].entries()) {
        mix.add(
          rumble(
            0.3,
            seed + i,
            [
              [0, 9000],
              [0.06, 2500],
              [0.3, 500],
            ],
            pluck(0.002, 0.03),
          ),
          start,
          level,
        );
      }
      const rolling = (t) => pluck(0.05, 0.33)(t) * (0.75 + 0.25 * Math.sin(44 * t));
      return mix
        .add(
          rumble(
            1.4,
            seed + 5,
            [
              [0, 1200],
              [0.4, 350],
              [1.4, 110],
            ],
            rolling,
          ),
          0.12,
          2.6,
        )
        .room(0.5, 0.9, 2200);
    },
  },
  "weather-blizzard": {
    level: -22,
    hit: 0.5,
    make(seed) {
      const howl = (hz, q) =>
        shape(
          filter(
            pink(1.4, seed + hz),
            "band",
            glide([
              [0, hz],
              [0.5, hz * 1.9],
              [0.9, hz * 1.35],
              [1.4, hz * 0.9],
            ]),
            q,
          ),
          line([
            [0, 0],
            [0.5, 1],
            [1.4, 0],
          ]),
        );
      return new Mix(1.7)
        .add(whoosh(1.35, 0.5, seed, { low: 400, high: 2600 }), 0, 1, leftToRight(1.3))
        .add(howl(900, 16), 0, 1.6, leftToRight(1.3))
        .add(howl(1350, 18), 0.08, 1.1, 0.3)
        .room(0.5, 0.7, 4500);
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
    make: (seed) =>
      // The card, then the lock behind it.
      new Mix(0.8)
        .add(fwup(1, { speed: 0.8, peak: 0.03 }))
        .add(clank(880, 0.03), 0.13, 0.4)
        .add(clank(620, 0.055), 0.21, 0.5)
        .add(slap(seed, { bright: 2000, body: 190, weight: 0.8, decay: 0.016 }), 0.21, 0.4)
        .room(0.35, 0.45, 3000),
  },
  "stone-glow": {
    level: -23,
    hit: 0.7,
    make(seed) {
      const pitch = glide([
        [0, 82],
        [0.7, 123],
      ]);
      const swell = line([
        [0, 0],
        [0.7, 1],
        [1.15, 0],
      ]);
      const hum = drive(
        sum(
          tone(1.15, pitch),
          gain(
            tone(1.15, (t) => pitch(t) * 2),
            0.6,
          ),
          gain(
            tone(1.15, (t) => pitch(t) * 3.01),
            0.4,
          ),
        ),
        2,
      );
      const opening = filter(
        hum,
        "low",
        glide([
          [0, 250],
          [0.7, 1500],
          [1.15, 400],
        ]),
      );
      return new Mix(1.4)
        .add(
          shape(opening, (t) => swell(t) * (0.85 + 0.15 * Math.sin(50 * t))),
          0,
          0.4,
        )
        .add(whoosh(1.1, 0.7, seed, { low: 250, high: 1800 }), 0, 0.7)
        .room(0.45, 0.6, 3000);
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
        [0.85, 0],
      ]);
      const rocket = rumble(
        0.85,
        seed,
        [
          [0, 300],
          [0.4, 1600],
          [0.85, 260],
        ],
        (t) => swell(t) * (0.8 + 0.2 * Math.sin(170 * t)),
      );
      return new Mix(1.05)
        .add(rocket, 0, 2, leftToRight(0.8))
        .add(whoosh(0.8, 0.42, seed + 1, { low: 500, high: 3400 }), 0, 0.8, leftToRight(0.8))
        .room(0.35, 0.45, 2800);
    },
  },
  "ship-blast": {
    level: -14,
    hit: 0.03,
    make: (seed) =>
      new Mix(1.6)
        .add(thud(1, seed, { from: 140, to: 36, decay: 0.26, grit: 1.1, dull: 1100 }), 0.01, 1.2)
        .add(
          rumble(
            1.4,
            seed + 1,
            [
              [0, 3800],
              [0.15, 900],
              [1.4, 120],
            ],
            pluck(0.006, 0.24),
          ),
          0.01,
          2.4,
        )
        .room(0.5, 0.8, 2200),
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
