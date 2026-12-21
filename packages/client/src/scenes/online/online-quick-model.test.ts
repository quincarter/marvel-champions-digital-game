import { describe, expect, it } from "vitest";
import { quickModelOf, scenarioChips, QUICK_SCENARIO_CHIPS } from "./online-quick-model.js";
import { DEFAULT_QUICK_PICKS } from "./quick-match.js";
import { currentScenarios } from "../../content/pool.js";

const input = { open: true, busy: false, looking: false, picks: DEFAULT_QUICK_PICKS, query: "" };

describe("quickModelOf", () => {
  it("is just the line and the button while closed", () => {
    const m = quickModelOf({ ...input, open: false });
    expect(m.toggle).toEqual({ label: "Quick match", open: false, action: { type: "quick-open" } });
    expect(m.form).toBeNull();
    expect(m.looking).toBeNull();
  });

  it("offers Any plus each choice for scenario, difficulty and mode, and says what is picked", () => {
    const m = quickModelOf({ ...input, picks: { scenario: null, difficulty: "expert", kind: "standard" } });
    const form = m.form!;
    expect(form.groups.map((g) => g.id)).toEqual(["scenario", "difficulty", "kind"]);
    const difficulty = form.groups[1]!.chips;
    expect(difficulty.map((c) => [c.key, c.selected])).toEqual([
      ["quick:difficulty:any", false],
      ["quick:difficulty:standard", false],
      ["quick:difficulty:expert", true],
      ["quick:difficulty:extreme", false],
    ]);
    expect(form.groups[2]!.chips.map((c) => c.key)).toEqual([
      "quick:kind:any",
      "quick:kind:standard",
      "quick:kind:epic",
      "quick:kind:competitive",
    ]);
    expect(form.summary).toBe("Looking for: Any scenario · Expert · Standard");
    expect(form.go).toEqual({ label: "Find a seat", action: { type: "quick-go" } });
    expect(form.groups[1]!.chips[2]!.action).toEqual({ type: "quick-pick", pick: "difficulty", value: "expert" });
  });

  it("swaps the form for Looking for a seat and Cancel while searching", () => {
    const m = quickModelOf({ ...input, looking: true, busy: true });
    expect(m.form).toBeNull();
    expect(m.looking).toEqual({
      label: "Looking for a seat…",
      cancel: "Cancel",
      action: { type: "quick-cancel" },
    });
  });
});

describe("scenarioChips", () => {
  const first = currentScenarios()[0]!;
  it("lists Any then the first scenarios when the search is empty", () => {
    const chips = scenarioChips(DEFAULT_QUICK_PICKS, "");
    expect(chips[0]!.key).toBe("quick:scenario:any");
    expect(chips[0]!.selected).toBe(true);
    expect(chips).toHaveLength(1 + QUICK_SCENARIO_CHIPS);
  });

  it("finds a scenario with a fuzzy, accent-free search, and keeps the picked one on screen", () => {
    const found = scenarioChips(DEFAULT_QUICK_PICKS, first.name.toUpperCase().slice(0, 5));
    expect(found.some((c) => c.key === `quick:scenario:${first.id as string}`)).toBe(true);
    const other = currentScenarios().at(-1)!;
    const kept = scenarioChips({ ...DEFAULT_QUICK_PICKS, scenario: other.id as string }, first.name);
    expect(kept[1]!.key).toBe(`quick:scenario:${other.id as string}`);
    expect(kept[1]!.selected).toBe(true);
  });
});
