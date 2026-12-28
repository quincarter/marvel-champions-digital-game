/**
 * What the card spotlights add on a table of loose cards (#659): their sounds, and the boost number's pop
 * (boost-flip.json). Their look and timing are `view/boost-spotlight.ts`'s and `view/encounter-spotlight.ts`'s.
 */
import { animationSoundCueMs, type AnimationSound } from "./animation-sounds.js";
import { SPOTLIGHT_INTRO_MS, SPOTLIGHT_OPEN_MS, spotlightLeaveAt, type SpotlightTiming } from "./boost-spotlight.js";
import { ENCOUNTER_ENTER_MS, ENCOUNTER_TURN_MS, encounterTurnAt, type EncounterTiming } from "./encounter-spotlight.js";
import { lerp } from "./motion-math.js";
import type { VillainCue } from "./loose-villain-motion.js";

/** When the boost card shows its face, halfway through its turn, and when its number pops after. */
export const BOOST_FACE_AT = (SPOTLIGHT_OPEN_MS + SPOTLIGHT_INTRO_MS) / 2;
export const BOOST_POP_AT = BOOST_FACE_AT + 280;

const meeting = (name: AnimationSound, moment: number): VillainCue => ({
  name,
  at: Math.max(0, moment - animationSoundCueMs(name)),
});

/** A quick press sends the card on before its pop: the number pops as it leaves. */
export const boostPopAt = (timing: SpotlightTiming): number => Math.min(BOOST_POP_AT, spotlightLeaveAt(timing));

/** `bonus`: the card adds something. No boost icons, or cancelled ones, make no bonus sound. */
export function boostSpotlightCues(timing: SpotlightTiming, bonus = true): readonly VillainCue[] {
  return [
    meeting("card-flipped", BOOST_FACE_AT),
    ...(bonus ? [meeting("boost-bonus", boostPopAt(timing))] : []),
    meeting("card-discarded", spotlightLeaveAt(timing)),
  ];
}

/** An encounter card leaves for wherever it goes; one that goes to the discard pile flies there with its own sound. */
export function encounterSpotlightCues(timing: EncounterTiming, faceUp: boolean): readonly VillainCue[] {
  // One that came in face up is revealed as it arrives.
  const faceAt = faceUp ? ENCOUNTER_ENTER_MS : encounterTurnAt(timing) + ENCOUNTER_TURN_MS / 2;
  return [meeting("encounter-reveal", faceAt)];
}

/** Plays each of `cues` due by `elapsed` that `sounded` does not have yet: a redraw never plays one again. */
export function playDueCues(
  cues: readonly VillainCue[],
  elapsed: number,
  sounded: Set<AnimationSound>,
  play: (sound: AnimationSound) => void,
): void {
  for (const cue of cues) {
    if (elapsed < cue.at || sounded.has(cue.name)) continue;
    sounded.add(cue.name);
    play(cue.name);
  }
}

/** The boost number `ms` after it pops: past its size with a twist, then settled. Before that it is not there. */
export function boostNumberPop(ms: number): { readonly scale: number; readonly angle: number; readonly alpha: number } {
  if (ms < 0) return { scale: 0.2, angle: -20, alpha: 0 };
  if (ms < 202) return { scale: lerp(0.2, 1.2, ms / 202), angle: lerp(-20, 5, ms / 202), alpha: 1 };
  if (ms < 343) return { scale: lerp(1.2, 1, (ms - 202) / 141), angle: lerp(5, 0, (ms - 202) / 141), alpha: 1 };
  return { scale: 1, angle: 0, alpha: 1 };
}
