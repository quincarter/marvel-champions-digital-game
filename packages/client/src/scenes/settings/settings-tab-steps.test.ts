import { describe, expect, test } from "vitest";
import type { FocusStop } from "../focus-route.js";
import { withTabSteps } from "./settings-tab-steps.js";

const at = (x: number, y: number): FocusStop => ({ rect: { x, y, width: 100, height: 44 }, activate: () => {} });

/** The Cards tab: a choice at the right, its last option wrapped onto a second line, then a switch. */
const STOPS = new Map<string, FocusStop>([
  ["search-toggle", at(800, 0)],
  ["tab:gameplay", at(0, 60)],
  ["tab:cards", at(100, 60)],
  ["row:card-size:fit", at(600, 120)],
  ["row:card-size:large", at(700, 120)],
  ["row:card-size:extra", at(600, 170)],
  ["row:large-schemes", at(0, 240)],
]);

function press(from: string, direction: "up" | "down" | "left" | "right", openTab = "tab:cards") {
  let went: string | null = null;
  const stops = withTabSteps([...STOPS.keys()], STOPS, openTab, (key) => (went = key));
  const took = stops.get(from)!.steer?.(direction) ?? false;
  return { took, went };
}

describe("withTabSteps", () => {
  test("a tab's Up is the search and its Down the page's first control", () => {
    expect(press("tab:gameplay", "up").went).toBe("search-toggle");
    expect(press("tab:gameplay", "down").went).toBe("row:card-size:fit");
    expect(press("tab:gameplay", "right")).toEqual({ took: false, went: null });
  });

  test("Up from the first line is the open tab; a wrapped line and the rows below keep their own Up", () => {
    expect(press("row:card-size:large", "up").went).toBe("tab:cards");
    expect(press("row:card-size:extra", "up")).toEqual({ took: false, went: null });
    expect(press("row:large-schemes", "up")).toEqual({ took: false, went: null });
  });

  test("with the search open (no tabs) nothing is steered", () => {
    expect(press("row:card-size:fit", "up", "tab:none")).toEqual({ took: false, went: null });
  });
});
