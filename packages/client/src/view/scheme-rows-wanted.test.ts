import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { rowsWanted, showRow } from "./scheme-rows-wanted.js";
import { VariableListScroll } from "./variable-list-scroll.js";

const id = (name: string): InstanceId => name as InstanceId;
const ids = [id("main"), id("side"), id("captor")];
const held = (scheme: InstanceId): readonly InstanceId[] => (scheme === "captor" ? [id("captive")] : []);

describe("the rows a pick asks a scrolling scheme list to show", () => {
  it("counts the scheme holding a captive that can be picked", () => {
    expect(rowsWanted(ids, [id("captive")], held)).toEqual([{ at: 2, held: true }]);
    expect(rowsWanted(ids, [id("side")], held)).toEqual([{ at: 1, held: false }]);
    expect(rowsWanted(ids, [id("elsewhere")], held)).toEqual([]);
  });

  it("scrolls the captive's line, at the row's foot, into view", () => {
    const heights = [120, 120, 260];
    for (const view of [200, 300]) {
      const scroll = new VariableListScroll();
      showRow(scroll, { at: 2, held: true }, 2, heights, view);
      expect(scroll.offsetPx).toBe(500 - view);
    }
  });
});
