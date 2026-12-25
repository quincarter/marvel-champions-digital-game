/**
 * How the Aftermath groups what was logged: a reason once per instruction, a consequence once per run of the same one.
 */
import { describe, expect, it } from "vitest";
import type { RecapRow } from "../../../view/campaign-recap-model.js";
import { recapModelOf } from "./recap.js";

const row = (key: string, over: Partial<RecapRow> = {}): RecapRow => ({
  key,
  headline: "+1 unit → Groot",
  count: null,
  tone: "help",
  why: "Record 1[per_hero] units.",
  citation: "MC16 p. 8",
  next: "Spend them.",
  ...over,
});

describe("recapModelOf", () => {
  it("says a shared reason and a shared consequence once, in words rather than icon markup", () => {
    const model = recapModelOf([row("a"), row("b"), row("c", { why: "Another.", tone: "harm", next: null })])!;
    expect(model.groups.map((group) => group.rows.map((r) => [r.key, r.next, r.mark.tone]))).toEqual([
      [
        ["a", null, "help"],
        ["b", "Spend them.", "help"],
      ],
      [["c", null, "harm"]],
    ]);
    expect(model.groups[0]!.why).toBe("Record 1 per hero units.");
  });

  it("is nothing when nothing was logged", () => {
    expect(recapModelOf([])).toBeNull();
  });
});
