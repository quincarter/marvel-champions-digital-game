import { describe, expect, test } from "vitest";
import { dragAxisOf } from "./drag-axis.js";
import { HoldGesture, HOLD_SLOP_PX } from "./hold-gesture.js";

describe("dragAxisOf", () => {
  test("undecided inside the slop, either way", () => {
    expect(dragAxisOf(0, 0)).toBeNull();
    expect(dragAxisOf(HOLD_SLOP_PX - 1, -(HOLD_SLOP_PX - 1))).toBeNull();
  });

  test("a mostly sideways swipe with some drift is sideways, a mostly vertical one is vertical", () => {
    expect(dragAxisOf(14, 6)).toBe("x");
    expect(dragAxisOf(-20, 9)).toBe("x");
    expect(dragAxisOf(5, -13)).toBe("y");
    // A dead diagonal is the scroll's, as the hold gesture reads it.
    expect(dragAxisOf(12, 12)).toBe("y");
  });

  test("agrees with a card's own hold gesture on every diagonal (the strip and the page never both take a press)", () => {
    for (let dx = -30; dx <= 30; dx += 1) {
      for (let dy = -30; dy <= 30; dy += 1) {
        const gesture = new HoldGesture({ canInspect: false, canDrag: true });
        gesture.down(100, 100, false);
        const dragging = gesture.move(100 + dx, 100 + dy);
        const axis = dragAxisOf(dx, dy);
        expect(dragging, `${dx},${dy}`).toBe(axis === "x");
      }
    }
  });
});
