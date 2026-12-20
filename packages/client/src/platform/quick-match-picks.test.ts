// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { loadQuickPicks, QUICK_PICKS_KEY, saveQuickPicks } from "./quick-match-picks.js";

beforeEach(() => localStorage.clear());

describe("quick match picks", () => {
  it("round-trips the picks as one mc-* entry", () => {
    saveQuickPicks({ scenario: "rhino", difficulty: "expert", kind: "epic" });
    expect(QUICK_PICKS_KEY.startsWith("mc-")).toBe(true);
    expect(loadQuickPicks()).toEqual({ scenario: "rhino", difficulty: "expert", kind: "epic" });
  });

  it("reads anything unreadable or out of range as any", () => {
    expect(loadQuickPicks()).toEqual({ scenario: null, difficulty: null, kind: null });
    localStorage.setItem(QUICK_PICKS_KEY, "{nope");
    expect(loadQuickPicks().kind).toBeNull();
    localStorage.setItem(QUICK_PICKS_KEY, JSON.stringify({ scenario: "bad id", difficulty: "hard", kind: "campaign" }));
    expect(loadQuickPicks()).toEqual({ scenario: null, difficulty: null, kind: null });
  });
});
