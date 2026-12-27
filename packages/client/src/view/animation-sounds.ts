/**
 * The table animations' sounds (#659): one name for each moment. The files live in `audio/sfx/animations/` and are made
 * by `scripts/make-sfx.mjs`. The music controller plays them (`audio/music-controller.ts`'s `playAnimationSound`).
 *
 * A name is a movement starting or something landing, never a whole animation, so an animation calls each one from the
 * step it belongs to and a changed timing cannot leave a sound behind. An attack's hit on an enemy and a thwart's on a
 * scheme are the game's own `basic-attack` and `basic-thwart` (`view/sound-effects.ts`). Where a movement's sound has a
 * moment of its own to line up with, the name says when that is, counted from the start of the sound.
 */
export type AnimationSound =
  // Setting up
  /** 1.1 s of rolling, then it settles. */
  | "mat-roll"
  /** They stop 500 ms in. */
  | "sides-slide-in"
  | "layout-switch"
  | "card-held-up"
  | "card-slams"
  | "card-dealt"
  | "encounter-dealt"
  | "token-lands"
  // A turn
  | "card-spent"
  /** Start it 380 ms before the hit. */
  | "lunge"
  | "event-rise"
  | "event-strike"
  | "card-discarded"
  // The villain phase
  /** It arrives 240 ms in. */
  | "phase-banner"
  /** It stops 460 ms in. */
  | "villain-panel"
  | "threat-added"
  /** It turns 120 ms in. */
  | "card-flipped"
  /** It turns 120 ms in. */
  | "encounter-reveal"
  | "boost-bonus"
  | "villain-strike"
  // Changing form
  /** It turns 230 ms in. */
  | "form-change"
  /** Start it 740 ms before `giant-lands`. */
  | "form-grow"
  | "giant-lands"
  | "form-shrink"
  | "form-pop"
  | "form-solid"
  /** It peaks 700 ms in. */
  | "form-phase"
  | "form-energy"
  // Speech bubbles, and the stacks on phones
  | "bubble-pop"
  | "stack-fan"
  | "stack-fold"
  // Shared by many cards
  | "card-lands"
  | "word-stamp"
  | "triumph"
  // Heroes with extra decks
  | "ninja-blade"
  | "weather-sun"
  | "weather-wind"
  | "weather-thunder"
  | "lightning"
  | "weather-blizzard"
  // Deadpool's games
  | "line-pop"
  // Team-ups, captured allies and Infinity Stones
  | "team-up"
  | "ally-captured"
  /** It peaks 700 ms in. */
  | "stone-glow"
  | "stone-set"
  // Galaxy's Most Wanted
  /** It passes 420 ms in. */
  | "ship-swoop"
  | "ship-blast"
  // The other campaigns
  | "spell-tick"
  /** The burst is 90 ms in. */
  | "spell-goes-off"
  /** It passes 450 ms in. */
  | "glider-flight"
  | "bell-rings"
  | "lock-off"
  /** The bars stop 610 ms in. */
  | "cell-opens"
  /** It arrives 420 ms in. */
  | "rooftop-climb"
  /** It stops 1.1 s in. */
  | "wheel-spin"
  | "enthralled";

/**
 * How many takes each sound has. One that repeats often has a few, played in turn, so a hand being dealt does not tick
 * like a machine. A sound with one take is `<name>.mp3`; with more, `<name>-1.mp3` and on.
 */
export const ANIMATION_SOUND_TAKES: Readonly<Record<AnimationSound, number>> = {
  "mat-roll": 1,
  "sides-slide-in": 1,
  "layout-switch": 1,
  "card-held-up": 1,
  "card-slams": 1,
  "card-dealt": 3,
  "encounter-dealt": 2,
  "token-lands": 1,
  "card-spent": 2,
  lunge: 2,
  "event-rise": 1,
  "event-strike": 1,
  "card-discarded": 2,
  "phase-banner": 1,
  "villain-panel": 1,
  "threat-added": 1,
  "card-flipped": 2,
  "encounter-reveal": 1,
  "boost-bonus": 1,
  "villain-strike": 1,
  "form-change": 1,
  "form-grow": 1,
  "giant-lands": 1,
  "form-shrink": 1,
  "form-pop": 1,
  "form-solid": 1,
  "form-phase": 1,
  "form-energy": 1,
  "bubble-pop": 2,
  "stack-fan": 1,
  "stack-fold": 1,
  "card-lands": 2,
  "word-stamp": 1,
  triumph: 1,
  "ninja-blade": 1,
  "weather-sun": 1,
  "weather-wind": 1,
  "weather-thunder": 1,
  lightning: 1,
  "weather-blizzard": 1,
  "line-pop": 3,
  "team-up": 1,
  "ally-captured": 1,
  "stone-glow": 1,
  "stone-set": 1,
  "ship-swoop": 1,
  "ship-blast": 1,
  "spell-tick": 2,
  "spell-goes-off": 1,
  "glider-flight": 1,
  "bell-rings": 1,
  "lock-off": 1,
  "cell-opens": 1,
  "rooftop-climb": 1,
  "wheel-spin": 1,
  enthralled: 1,
};

export const ANIMATION_SOUNDS = Object.keys(ANIMATION_SOUND_TAKES) as AnimationSound[];

/** Every one plays at this level: how loud each is beside the others is already in its file (`level` in its recipe). */
export const ANIMATION_SOUND_VOLUME = 0.7;

/** The same sound again within this long is one sound: several cards landing on one frame make one tick, not a crack. */
export const ANIMATION_SOUND_GAP_MS = 30;

/** The file names, without `.mp3`, of a sound's takes. */
export function animationSoundFiles(sound: AnimationSound): string[] {
  const takes = ANIMATION_SOUND_TAKES[sound];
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
