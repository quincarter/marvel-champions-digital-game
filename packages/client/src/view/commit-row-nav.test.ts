import { describe, expect, test } from "vitest";
import { commitStepDown, commitStepUp, nearestCommit } from "./commit-row-nav.js";
import type { Rect } from "./layout.js";

const r = (x: number, width = 100): Rect => ({ x, y: 0, width, height: 40 });
const rects: Record<string, Rect> = {
  "option:a": r(0),
  "option:f": r(1000),
  confirm: r(0, 200),
  decline: r(212, 150),
};
const rectOf = (key: string): Rect | undefined => rects[key];

describe("the opening hand's commit row", () => {
  test("Down from the leftmost card reaches Mulligan, from a far-right card the nearer Keep", () => {
    expect(commitStepDown("option:a", rectOf, ["option:a", "option:f"])).toBe("confirm");
    expect(commitStepDown("option:f", rectOf, ["option:a", "option:f"])).toBe("decline");
  });
  test("Down from anything but a card does nothing", () => {
    expect(commitStepDown("confirm", rectOf, [])).toBeNull();
    expect(commitStepDown(null, rectOf, [])).toBeNull();
  });
  test("a missing commit rect is skipped", () => {
    expect(nearestCommit(r(0), (k) => (k === "decline" ? rects.decline : undefined))).toBe("decline");
    expect(nearestCommit(r(0), () => undefined)).toBeNull();
  });
  test("Up returns to the card Down left from, while it is still in the route", () => {
    expect(commitStepUp("decline", "option:f", rectOf, ["option:f", "confirm"])).toBe("option:f");
    expect(commitStepUp("decline", "option:gone", rectOf, ["option:f"])).toBeNull();
    expect(commitStepUp("option:f", "option:f", rectOf, ["option:f"])).toBeNull();
  });

  test("a hand in two rows is walked row by row, and only its last row reaches the answers", () => {
    // Three over two, the second row centred under the first.
    const grid: Record<string, Rect> = {
      "option:1": { x: 0, y: 0, width: 100, height: 140 },
      "option:2": { x: 110, y: 0, width: 100, height: 140 },
      "option:3": { x: 220, y: 0, width: 100, height: 140 },
      "option:4": { x: 55, y: 150, width: 100, height: 140 },
      "option:5": { x: 165, y: 150, width: 100, height: 140 },
      confirm: { x: 110, y: 320, width: 100, height: 40 },
    };
    const of = (key: string): Rect | undefined => grid[key];
    const route = Object.keys(grid);
    expect(commitStepDown("option:3", of, route)).toBe("option:5");
    expect(commitStepDown("option:1", of, route)).toBe("option:4");
    expect(commitStepDown("option:4", of, route)).toBe("confirm");
    expect(commitStepUp("option:5", null, of, route)).toBe("option:2");
    expect(commitStepUp("option:2", null, of, route)).toBeNull();
    expect(commitStepUp("confirm", "option:4", of, route)).toBe("option:4");
  });

  test("Continue, in the answers' place while a new hand is read, is stepped to and from like them (#1827)", () => {
    const of = (key: string): Rect | undefined =>
      key === "continue" ? r(40, 260) : rects[key]?.y === 0 && key.startsWith("option:") ? rects[key] : undefined;
    expect(commitStepDown("option:f", of, ["option:a", "option:f"])).toBe("continue");
    expect(commitStepUp("continue", "option:f", of, ["option:f", "continue"])).toBe("option:f");
  });
});
