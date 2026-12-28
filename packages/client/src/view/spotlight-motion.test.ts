import { describe, expect, it } from "vitest";
import { animationSoundCueMs, type AnimationSound } from "./animation-sounds.js";
import {
  BOOST_FACE_AT,
  boostNumberPop,
  boostSpotlightCues,
  encounterSpotlightCues,
  playDueCues,
} from "./spotlight-motion.js";

describe("the card spotlights' sounds", () => {
  const cues = boostSpotlightCues({ holdMs: 2000, releaseMs: null });

  it("plays each once, however often a redraw asks", () => {
    const sounded = new Set<AnimationSound>();
    const heard: AnimationSound[] = [];
    for (const elapsed of [0, BOOST_FACE_AT, BOOST_FACE_AT, 1000, 9000, 9000])
      playDueCues(cues, elapsed, sounded, (sound) => heard.push(sound));
    expect(heard).toEqual(["card-flipped", "boost-bonus", "card-discarded"]);
  });

  it("meets the face with the flip, and says no discard while the card waits", () => {
    expect(cues[0]!.at).toBe(BOOST_FACE_AT - animationSoundCueMs("card-flipped"));
    expect(boostSpotlightCues({ holdMs: null, releaseMs: null })[2]!.at).toBe(Number.POSITIVE_INFINITY);
  });

  it("has nothing to turn for a card that came in face up", () => {
    expect(encounterSpotlightCues({ turnMs: 0, holdMs: null, releaseMs: null }, true)).toEqual([]);
  });
});

describe("the boost number's pop", () => {
  it("is not there before, overshoots, and settles", () => {
    expect(boostNumberPop(-1).alpha).toBe(0);
    expect(boostNumberPop(202).scale).toBeCloseTo(1.2);
    expect(boostNumberPop(400)).toEqual({ scale: 1, angle: 0, alpha: 1 });
  });
});
