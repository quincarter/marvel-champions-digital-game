import { describe, expect, it } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import type { CharacterPanel } from "./board-model.js";
import { cornerMarked, footPlateRects, guardWord, withoutGuard } from "./foot-plates.js";
import { rectsOverlap } from "./layout.js";

const panel = (over: Partial<CharacterPanel>): CharacterPanel =>
  ({ keywords: [], grantedKeywords: [], inactiveKeywords: [], ...over }) as unknown as CharacterPanel;

describe("the Guard plate", () => {
  it("is said for a printed and for a granted Guard, but not while it is off", () => {
    expect(guardWord(panel({ keywords: ["quickstrike", "guard"] }))).toBe("Guard");
    expect(guardWord(panel({ grantedKeywords: ["guard"] }))).toBe("Guard");
    expect(guardWord(panel({ keywords: ["guard"], inactiveKeywords: ["guard"] }))).toBeNull();
    expect(guardWord(panel({ keywords: ["quickstrike"] }))).toBeNull();
  });

  it("is worded in Spanish too", () => {
    useSpanish();
    expect(guardWord(panel({ keywords: ["guard"] }))).toBe("Guardia");
    useEnglish();
  });

  it("leaves every other keyword to be said elsewhere", () => {
    expect(withoutGuard(["quickstrike", "guard", "villainous"])).toEqual(["quickstrike", "villainous"]);
  });
});

describe("cornerMarked", () => {
  const whole = { height: 200 };
  const ally = (statuses: readonly string[], over: Partial<CharacterPanel> = {}) =>
    panel({
      hp: { current: 3, max: 3 },
      stats: [{ label: "ATK", value: 1 }],
      statuses: statuses.map((status) => ({ status, count: 1 })),
      ...over,
    } as unknown as Partial<CharacterPanel>);

  it("has no mark in the corner for a Tough that has its plate", () => {
    expect(cornerMarked(ally([]), whole)).toBe(false);
    expect(cornerMarked(ally(["tough"]), whole)).toBe(false);
  });

  it("has one for any other status, for Retaliate, and for a Tough with no health to stand over", () => {
    expect(cornerMarked(ally(["tough", "stunned"]), whole)).toBe(true);
    expect(cornerMarked(ally([], { retaliate: 1 }), whole)).toBe(true);
    expect(cornerMarked(ally(["tough"], { hp: null }), whole)).toBe(true);
    expect(cornerMarked(ally(["tough"]), { height: 50 })).toBe(true);
  });
});

describe("footPlateRects", () => {
  const span = { x: 100, width: 160 };

  it("centres the plates over the health, side by side", () => {
    const [guard, tough] = footPlateRects(["Guard", "TOUGH"], span, 300);
    expect(guard!.y).toBe(tough!.y);
    expect(guard!.y + guard!.height).toBeLessThan(300);
    expect(guard!.x + tough!.x + tough!.width).toBeCloseTo((span.x + span.width / 2) * 2);
    expect(rectsOverlap(guard!, tough!)).toBe(false);
  });

  it("stacks them on a narrow card and never leaves it", () => {
    const narrow = { x: 10, width: 70 };
    const plates = footPlateRects(["Guard", "TOUGH ×2"], narrow, 100);
    expect(plates[1]!.y + plates[1]!.height).toBeLessThanOrEqual(plates[0]!.y);
    for (const plate of plates) {
      expect(plate.x).toBeGreaterThanOrEqual(narrow.x);
      expect(plate.x + plate.width).toBeLessThanOrEqual(narrow.x + narrow.width);
    }
  });

  it("keeps clear of a stat badge beside it", () => {
    const badge = { x: 104, y: 260, width: 60, height: 36 };
    const [plate] = footPlateRects(["Guard"], span, 300, [badge]);
    expect(rectsOverlap(plate!, badge)).toBe(false);
  });
});
