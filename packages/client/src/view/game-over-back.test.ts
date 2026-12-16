import { describe, expect, it } from "vitest";
import { backToVillainsOffered, type BackToVillainsInput } from "./game-over-back.js";

const solo: BackToVillainsInput = { hasGame: true, campaign: false, guided: false, inRoom: false, seatUp: false };

describe("backToVillainsOffered (#1521)", () => {
  it("offers the villain list after a single player standalone game", () => {
    expect(backToVillainsOffered(solo)).toBe(true);
  });

  it.each<[string, Partial<BackToVillainsInput>]>([
    ["no game on the session", { hasGame: false }],
    ["a campaign scenario, which goes on through Continue the campaign", { campaign: true }],
    ["a tutorial or aspect lesson", { guided: true }],
    ["a room's game, for its host or a watcher", { inRoom: true }],
    ["a guest's seat game", { seatUp: true }],
  ])("does not offer it for %s", (_name, change) => {
    expect(backToVillainsOffered({ ...solo, ...change })).toBe(false);
  });
});
