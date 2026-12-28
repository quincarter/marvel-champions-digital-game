/**
 * The sounds of cards moving on a table of loose cards (#659), and how they share the work with the sounds the table
 * plays as a command lands (`view/sound-effects.ts`), so that a card or a blow is heard once: never twice, never not at
 * all.
 */
import { animationSoundCueMs, type AnimationSound } from "./animation-sounds.js";
import type { SoundEffect } from "./sound-effects.js";

/** The game's own sounds for a blow: played whole, and even where the motion is cut short, since the blow landed. */
export type HitSound = "basic-attack" | "basic-thwart";

export interface MotionCue {
  readonly name: AnimationSound | HitSound;
  /** When it starts, in ms of the motion. */
  readonly at: number;
}

export const isHitSound = (name: string): name is HitSound => name === "basic-attack" || name === "basic-thwart";

/** `name`, started so that the moment inside it that something should meet comes at `moment`. */
export function cueFor(name: MotionCue["name"], moment: number): MotionCue {
  return { name, at: isHitSound(name) ? moment : Math.max(0, moment - animationSoundCueMs(name)) };
}

export interface SoundingCommand {
  /** What the table would play as the command lands. */
  readonly effects: readonly SoundEffect[];
  /** The motion's sounds; none where nothing moves. */
  readonly cues: readonly MotionCue[];
  /** The motion shows every card this command played or put into play. */
  readonly shown: boolean;
  /** It answers a question of the command before it, so what that one left open goes on. */
  readonly answers: boolean;
}

/** What a command leaves open for one that answers it. */
export interface OpenSounds {
  /** Blows heard before their hit was shown. */
  readonly heard: ReadonlySet<HitSound>;
  /** The card played has been heard by its own sound. */
  readonly own: boolean;
}
export const NOTHING_OPEN: OpenSounds = { heard: new Set(), own: false };

export interface SharedSounds {
  /** What still plays as the command lands. */
  readonly now: readonly SoundEffect[];
  /** What the motion leaves out. */
  readonly muted: ReadonlySet<MotionCue["name"]>;
  readonly open: OpenSounds;
}

/** Who plays what for a command: the table as it lands, or the motion in its own time. */
export function shareSounds({ effects, cues, shown, answers }: SoundingCommand, before: OpenSounds): SharedSounds {
  const { heard, own: ownBefore } = answers ? before : NOTHING_OPEN;
  const moves = new Set(cues.map((cue) => cue.name));
  const muted = new Set<MotionCue["name"]>();
  // A Spell, or a card with a sound of its own, keeps it in place of the event's. Another card played in answer
  // is heard as itself.
  const own =
    (ownBefore && !effects.includes("card-played")) ||
    effects.some((effect) => !isHitSound(effect) && effect !== "card-played" && effect !== "hand-refill");
  if (own) muted.add("event-rise").add("event-strike");
  const now = effects.filter((effect) =>
    isHitSound(effect) ? !moves.has(effect) : effect !== "card-played" || !shown,
  );
  const open = new Set(heard);
  for (const hit of ["basic-attack", "basic-thwart"] as const) {
    if (now.includes(hit)) open.add(hit);
    else if (moves.has(hit)) {
      if (!effects.includes(hit) && open.has(hit)) muted.add(hit);
      open.delete(hit);
    }
  }
  return { now, muted, open: { heard: open, own } };
}
