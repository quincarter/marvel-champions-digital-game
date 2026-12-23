import { describe, expect, it } from "vitest";
import { rulesOnTopOf, rulesStillSent } from "./lobby-rules-patch.js";

describe("changing a room's table rules before the room answers", () => {
  it("adds the second change to the first instead of undoing it", () => {
    const seen = { epicTimeLimitMinutes: 60 };
    const first = rulesOnTopOf(null, seen, { ...seen, a: true });
    // The lobby still shows neither, so the second change is worked out without the first.
    expect(rulesOnTopOf(first, seen, { ...seen, b: true })).toEqual({ epicTimeLimitMinutes: 60, a: true, b: true });
    expect(rulesOnTopOf(first, seen, {})).toEqual({ a: true });
  });

  it("waits for the room to show the last change, and gives up on a refusal or a lost connection", () => {
    const sent = { a: true, b: true };
    const room = { shown: { a: true }, refused: false, connected: true };
    expect(rulesStillSent(sent, room)).toEqual(sent);
    expect(rulesStillSent(sent, { ...room, shown: { a: true, b: true } })).toBeNull();
    expect(rulesStillSent(sent, { ...room, refused: true })).toBeNull();
    expect(rulesStillSent(sent, { ...room, connected: false })).toBeNull();
  });
});
