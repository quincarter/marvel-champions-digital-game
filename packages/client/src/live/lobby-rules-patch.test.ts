import { describe, expect, it } from "vitest";
import { rulesOnTopOf } from "./lobby-rules-patch.js";

describe("a change to a room's table rules", () => {
  it("changes only its own keys, whatever else the base has by now", () => {
    const seen = { epicTimeLimitMinutes: 60, old: true };
    const base = { ...seen, a: true };
    expect(rulesOnTopOf(base, seen, { ...seen, b: true })).toEqual({ ...base, b: true });
    expect(rulesOnTopOf(base, seen, { old: true })).toEqual({ old: true, a: true });
  });
});
