import { appSession } from "../session.js";
import type { SpotlightSounds } from "../ui/boost-spotlight.js";
import type { AnimationSound } from "../view/animation-sounds.js";

/** What a spotlight's draw takes on a table of loose cards; nothing on any other, which stays as it is. */
export function spotlightSounds(
  loose: boolean | undefined,
  sounded: Set<AnimationSound>,
): { readonly motion?: SpotlightSounds } {
  const play = (sound: AnimationSound): void => void appSession().music?.playAnimationSound(sound);
  return loose ? { motion: { sounded, play } } : {};
}
