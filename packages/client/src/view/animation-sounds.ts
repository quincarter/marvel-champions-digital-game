/**
 * The table animations' sounds (#659): one name for each moment. The files live in `audio/sfx/animations/` and are made
 * by `scripts/make-sfx.mjs`. The music controller plays them (`audio/music-controller.ts`'s `playAnimationSound`).
 *
 * A name is a movement starting or something landing, never a whole animation, so an animation calls each one from the
 * step it belongs to and a changed timing cannot leave a sound behind. An attack's hit on an enemy and a thwart's on a
 * scheme are the game's own `basic-attack` and `basic-thwart` (`view/sound-effects.ts`).
 */

/** What a sound is made of. */
interface AnimationSoundInfo {
  /**
   * How many takes it has, 1 unless said. One that repeats often has a few, played in turn, so a hand being dealt does
   * not tick like a machine. One take is `<name>.mp3`; more are `<name>-1.mp3` and on.
   */
  readonly takes?: number;
  /** The moment inside it that something on screen should meet, in ms from its start; the very start unless said. */
  readonly cueMs?: number;
}

const SOUNDS = {
  // Setting up
  "mat-roll": { cueMs: 1080 }, // the mat settles
  "sides-slide-in": { cueMs: 500 }, // the sides stop
  "layout-switch": {},
  "mat-ends-swap": {},
  "card-held-up": {},
  "card-slams": {},
  "card-dealt": { takes: 3 },
  "encounter-dealt": { takes: 2 },
  "deck-shuffle": {},
  "token-lands": {},
  // A turn
  "card-spent": { takes: 2 },
  lunge: { takes: 2, cueMs: 380 }, // the hit
  "event-rise": {},
  "event-strike": {},
  "card-discarded": { takes: 2 },
  // The villain phase
  "phase-banner": { cueMs: 240 }, // the banner arrives
  "villain-panel": { cueMs: 460 }, // the panel stops
  "threat-added": {},
  "card-flipped": { takes: 2, cueMs: 120 }, // the card is face up
  "encounter-reveal": { cueMs: 120 }, // the card is face up
  "boost-bonus": {},
  "villain-strike": {},
  // Changing form
  "form-change": { cueMs: 230 }, // the card turns
  "form-grow": { cueMs: 740 }, // `giant-lands`
  "giant-lands": {},
  "form-shrink": {},
  "form-pop": {},
  "form-solid": {},
  "form-phase": { cueMs: 650 }, // faintest
  "form-energy": {},
  // Speech bubbles, and the stacks on phones
  "bubble-pop": { takes: 2 },
  "stack-fan": {},
  "stack-fold": {},
  // Shared by many cards
  "card-lands": { takes: 2 },
  "word-stamp": {},
  triumph: {},
  // Heroes with extra decks
  "ninja-blade": {},
  "weather-sun": {},
  "weather-wind": {},
  "weather-thunder": {},
  lightning: {},
  "weather-blizzard": {},
  // Deadpool's games
  "line-pop": { takes: 3 },
  // Team-ups, captured allies and Infinity Stones
  "team-up": {},
  "ally-captured": {},
  "stone-glow": { cueMs: 700 }, // brightest
  "stone-set": {},
  // Galaxy's Most Wanted
  "ship-swoop": { cueMs: 420 }, // passing by
  "ship-blast": {},
  // The other campaigns
  "spell-tick": { takes: 2 },
  "spell-goes-off": { cueMs: 90 }, // the burst
  "glider-flight": { cueMs: 450 }, // passing by
  "bell-rings": {},
  "lock-off": {},
  "cell-opens": { cueMs: 610 }, // the bars stop
  "rooftop-climb": { cueMs: 420 }, // arriving
  "wheel-spin": { cueMs: 1100 }, // the wheel stops
  enthralled: {},
} as const satisfies Record<string, AnimationSoundInfo>;

export type AnimationSound = keyof typeof SOUNDS;

const infoOf = (sound: AnimationSound): AnimationSoundInfo => SOUNDS[sound];

export const ANIMATION_SOUNDS = Object.keys(SOUNDS) as AnimationSound[];

/** Every one plays at this level: how loud each is beside the others is already in its file (`level` in its recipe). */
export const ANIMATION_SOUND_VOLUME = 0.7;

/** The same sound again within this long is one sound: several cards landing on one frame make one tick, not a crack. */
export const ANIMATION_SOUND_GAP_MS = 30;

/**
 * How long after its start `sound` reaches the moment it is for: start a `lunge` this long before its hit. Work the
 * start out from this, never from a number of your own, so a sound that is remade needs only its
 * cue here changed.
 */
export function animationSoundCueMs(sound: AnimationSound): number {
  return infoOf(sound).cueMs ?? 0;
}

/** The file names, without `.mp3`, of a sound's takes. */
export function animationSoundFiles(sound: AnimationSound): string[] {
  const takes = infoOf(sound).takes ?? 1;
  return takes === 1 ? [sound] : Array.from({ length: takes }, (_, take) => `${sound}-${take + 1}`);
}

/** Picks which take plays next, and drops a repeat that comes too soon to be heard apart. */
export class AnimationSoundTakes {
  readonly #last = new Map<AnimationSound, { readonly at: number; readonly take: number }>();

  /** The file to play for `sound` at `now` (ms), or null when it only just played. */
  next(sound: AnimationSound, now: number): string | null {
    const last = this.#last.get(sound);
    if (last && now - last.at < ANIMATION_SOUND_GAP_MS) return null;
    const files = animationSoundFiles(sound);
    const take = last ? (last.take + 1) % files.length : 0;
    this.#last.set(sound, { at: now, take });
    return files[take] ?? null;
  }
}
