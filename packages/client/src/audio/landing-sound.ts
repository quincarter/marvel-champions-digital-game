/**
 * A table animation's sound that belongs to a movement coming to a stop (#659): it starts early enough that its own
 * moment (`animationSoundCueMs`) meets the stop, told the time by the movement itself, and is cut short only when the
 * movement is ended before it got there.
 */
import { appSession } from "../session.js";
import { animationSoundCueMs, type AnimationSound } from "../view/animation-sounds.js";

export interface LandingSound {
  /** The movement is this far in. */
  at(ms: number): void;
  /** The movement is over, wherever it had got to. */
  end(): void;
}

export function landingSound(sound: AnimationSound, landsMs: number): LandingSound {
  const startMs = Math.max(0, landsMs - animationSoundCueMs(sound));
  let stop: (() => void) | null = null;
  let landed = false;
  return {
    at(ms) {
      landed = ms >= landsMs;
      if (stop || ms < startMs) return;
      stop = appSession().music?.playAnimationSound(sound) ?? (() => {});
    },
    end() {
      if (!landed) stop?.();
    },
  };
}
