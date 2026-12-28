import { describe, expect, it } from "vitest";
import { animationSoundCueMs } from "./animation-sounds.js";
import { cueFor, shareSounds, type HitSound, type MotionCue } from "./motion-sounds.js";
import type { SoundEffect } from "./sound-effects.js";

interface Told {
  shown?: boolean;
  after?: { heard: HitSound[]; own: boolean };
}
/** `after`: what the command before it left open, which it answers. */
const share = (effects: SoundEffect[], cues: MotionCue["name"][], { shown = false, after }: Told = {}) => {
  const { now, muted, open } = shareSounds(
    { effects, cues: cues.map((name) => ({ name, at: 0 })), shown, answers: after !== undefined },
    after ? { heard: new Set(after.heard), own: after.own } : { heard: new Set(["basic-attack"]), own: true },
  );
  return { now, muted: [...muted], open: { heard: [...open.heard], own: open.own } };
};

describe("the sounds of cards moving", () => {
  it("starts a sound early enough for its moment, and never before the motion", () => {
    expect(cueFor("lunge", 820).at).toBe(820 - animationSoundCueMs("lunge"));
    expect(cueFor("lunge", 100).at).toBe(0);
    expect(cueFor("basic-attack", 820).at).toBe(820);
  });

  it("leaves a blow and a card it shows to the motion", () => {
    expect(share(["basic-attack"], ["lunge", "basic-attack"])).toEqual({
      now: [],
      muted: [],
      open: { heard: [], own: false },
    });
    expect(share(["card-played"], ["event-rise", "event-strike"], { shown: true }).now).toEqual([]);
    expect(share(["card-played"], ["weather-wind", "card-lands"], { shown: true }).now).toEqual([]);
  });

  it("plays everything at once where nothing moves", () => {
    const effects: SoundEffect[] = ["card-played", "basic-thwart", "hand-refill"];
    expect(share(effects, []).now).toEqual(effects);
  });

  it("still sounds a card entering play while something else moves", () => {
    expect(share(["card-played"], ["event-rise", "event-strike"]).now).toEqual(["card-played"]);
  });

  it("keeps a Spell's or a card's own sound in place of the event's, through the pick of its target", () => {
    const asked = share(["shield-toss"], ["card-spent", "event-rise"], { shown: true });
    expect(asked.now).toEqual(["shield-toss"]);
    expect(asked.muted).toEqual(["event-rise", "event-strike"]);
    expect(share([], ["event-strike"], { after: asked.open }).muted).toContain("event-strike");
    expect(share([], ["event-strike"]).muted, "a later command is its own").toEqual([]);
  });

  it("hears an event played in answer to such a card", () => {
    const after = { heard: [], own: true };
    expect(share(["card-played"], ["event-rise", "event-strike"], { shown: true, after }).muted).toEqual([]);
  });

  it("does not sound a blow again when its hit comes with an answer, whatever was played in between", () => {
    const asked = share(["basic-attack"], []);
    const waited = share(["card-played"], [], { after: asked.open });
    expect(waited.open.heard).toEqual(["basic-attack"]);
    const hit = share([], ["lunge", "basic-attack"], { after: waited.open });
    expect(hit.muted).toEqual(["basic-attack"]);
    expect(hit.open.heard).toEqual([]);
  });

  it("sounds the blow of a command of its own", () => {
    expect(share([], ["lunge", "basic-attack"]).muted).toEqual([]);
  });
});
