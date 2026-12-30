import { describe, expect, test } from "vitest";
import { INITIAL_LIVE_STATE } from "../live/watch-events.js";
import { footSigns, livePillKey, livePillOf } from "./live-pill.js";

describe("livePillOf", () => {
  test("says LIVE with a dot while the host is there, HOST AWAY with a hollow one while not", () => {
    expect(livePillOf({ ...INITIAL_LIVE_STATE, hostConnected: true })).toEqual({
      tone: "live",
      glyph: "\u25cf",
      word: "LIVE",
    });
    expect(livePillOf(INITIAL_LIVE_STATE)).toEqual({ tone: "away", glyph: "\u25cb", word: "HOST AWAY" });
  });

  test("says FEED LOST once following failed, and is gone when the game ends or it is an ordinary replay", () => {
    expect(livePillOf({ ...INITIAL_LIVE_STATE, over: true, failed: true })).toEqual({
      tone: "failed",
      glyph: null,
      word: "FEED LOST",
    });
    expect(livePillOf({ ...INITIAL_LIVE_STATE, over: true })).toBeNull();
    expect(livePillOf({ ...INITIAL_LIVE_STATE, over: true }, true)).toBeNull();
  });

  it("says why nothing moves while the server waits for its password, instead of blaming the host", () => {
    expect(livePillOf(INITIAL_LIVE_STATE, true)).toMatchObject({ word: "NEEDS PASSWORD" });
    expect(livePillOf(null)).toBeNull();
  });

  test("a redraw is keyed on the words, not on who is watching", () => {
    const a = livePillOf({ ...INITIAL_LIVE_STATE, hostConnected: true, watchers: 1 });
    const b = livePillOf({ ...INITIAL_LIVE_STATE, hostConnected: true, watchers: 5 });
    expect(livePillKey(a)).toBe(livePillKey(b));
    expect(livePillKey(a)).not.toBe(livePillKey(livePillOf(INITIAL_LIVE_STATE)));
    expect(livePillKey(null)).toBe("");
  });
});

describe("footSigns, an upright phone's replay bar (#659)", () => {
  const live = livePillOf({ ...INITIAL_LIVE_STATE, hostConnected: true });

  test("says LIVE by the step, and leaves the strip to its message", () => {
    expect(footSigns(live, null)).toEqual({ label: live, strip: null });
    expect(footSigns(live, "Sharing…")).toEqual({ label: live, strip: "Sharing…" });
  });

  test("says any other state on the strip alone, over a message rather than in place of it", () => {
    const away = livePillOf(INITIAL_LIVE_STATE);
    expect(footSigns(away, null)).toEqual({ label: null, strip: "○ HOST AWAY" });
    expect(footSigns(away, "Sharing…")).toEqual({ label: null, strip: "○ HOST AWAY\nSharing…" });
    expect(footSigns(livePillOf(INITIAL_LIVE_STATE, true), null).strip).toBe("NEEDS PASSWORD");
    expect(footSigns(livePillOf({ ...INITIAL_LIVE_STATE, over: true, failed: true }), null).strip).toBe("FEED LOST");
  });

  test("adds nothing to an ordinary replay", () => {
    expect(footSigns(null, "Made on another version")).toEqual({ label: null, strip: "Made on another version" });
    expect(footSigns(null, null)).toEqual({ label: null, strip: null });
  });
});
