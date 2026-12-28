import { describe, expect, it } from "vitest";
import { animationSoundCueMs, type AnimationSound } from "./animation-sounds.js";
import {
  BOOST_FACE_AT,
  boostNumberPop,
  BOOST_POP_AT,
  boostPopAt,
  boostSpotlightCues,
  encounterSpotlightCues,
  playDueCues,
} from "./spotlight-motion.js";
import { spotlightLeaveAt } from "./boost-spotlight.js";

describe("the card spotlights' sounds", () => {
  const cues = boostSpotlightCues({ holdMs: 2000, releaseMs: null });

  it("plays each once, however often a redraw asks", () => {
    const sounded = new Set<AnimationSound>();
    const heard: AnimationSound[] = [];
    for (const elapsed of [0, BOOST_FACE_AT, BOOST_FACE_AT, 1000, 9000, 9000])
      playDueCues(cues, elapsed, sounded, (sound) => heard.push(sound));
    expect(heard).toEqual(["card-flipped", "boost-bonus", "card-discarded"]);
  });

  it("says no bonus for a card that adds nothing", () => {
    const quiet = boostSpotlightCues({ holdMs: 2000, releaseMs: null }, false);
    expect(quiet.map((cue) => cue.name)).toEqual(["card-flipped", "card-discarded"]);
  });

  it("pops no later than the card leaves after a quick press", () => {
    const pressed = { holdMs: null, releaseMs: 100 };
    expect(boostPopAt(pressed)).toBe(spotlightLeaveAt(pressed));
    expect(boostPopAt({ holdMs: null, releaseMs: null })).toBe(BOOST_POP_AT);
  });

  it("meets the face with the flip, and says no discard while the card waits", () => {
    expect(cues[0]!.at).toBe(BOOST_FACE_AT - animationSoundCueMs("card-flipped"));
    expect(boostSpotlightCues({ holdMs: null, releaseMs: null })[2]!.at).toBe(Number.POSITIVE_INFINITY);
  });

  it("says the reveal once for a card that came in face up, and waits for the turn of one that did not", () => {
    const timing = { turnMs: null, holdMs: null, releaseMs: null };
    expect(encounterSpotlightCues(timing, true).map((cue) => cue.name)).toEqual(["encounter-reveal"]);
    expect(Number.isFinite(encounterSpotlightCues(timing, true)[0]!.at)).toBe(true);
    expect(encounterSpotlightCues(timing, false)[0]!.at).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("the boost number's pop", () => {
  it("is not there before, overshoots, and settles", () => {
    expect(boostNumberPop(-1).alpha).toBe(0);
    expect(boostNumberPop(202).scale).toBeCloseTo(1.2);
    expect(boostNumberPop(400)).toEqual({ scale: 1, angle: 0, alpha: 1 });
  });
});
