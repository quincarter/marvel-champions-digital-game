import { describe, expect, test } from "vitest";
import type { FocusStop } from "../focus-route.js";
import { withTabSteps } from "./settings-tab-steps.js";

const at = (x: number, y: number): FocusStop => ({ rect: { x, y, width: 100, height: 44 }, activate: () => {} });

const STOPS = new Map<string, FocusStop>([
  ["search-toggle", at(800, 0)],
  ["back", at(900, 0)],
  ["tab:gameplay", at(0, 60)],
  ["tab:cards", at(100, 60)],
  ["row:card-size:fit", at(600, 120)],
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

  test("Down from the search or Close is the open tab, whatever tab is drawn under it", () => {
    expect(press("search-toggle", "down").went).toBe("tab:cards");
    expect(press("back", "down").went).toBe("tab:cards");
    expect(press("back", "left")).toEqual({ took: false, went: null });
  });

  test("with the search open (no tabs) nothing is steered", () => {
    expect(press("back", "down", "tab:none")).toEqual({ took: false, went: null });
  });
});
