import { describe, expect, test } from "vitest";
import { AxisLock, dragAxisOf } from "./drag-axis.js";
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

describe("AxisLock", () => {
  test("a locked press is pending inside the slop, then keeps the axis it shows", () => {
    const lock = new AxisLock();
    lock.start(1, 100, 100, true);
    expect(lock.move(1, 105, 104)).toBe("pending");
    expect(lock.axis).toBeNull();
    expect(lock.move(1, 104, 114)).toBe("y");
    // Drifting sideways later does not flip it.
    expect(lock.move(1, 140, 116)).toBe("y");
    expect(lock.axis).toBe("y");
  });

  test("a mostly sideways swipe locks to x", () => {
    const lock = new AxisLock();
    lock.start(1, 100, 100, true);
    expect(lock.move(1, 114, 106)).toBe("x");
    expect(lock.move(1, 114, 160)).toBe("x");
  });

  test("an unlocked press and another pointer are free", () => {
    const lock = new AxisLock();
    lock.start(1, 100, 100, false);
    expect(lock.move(1, 101, 101)).toBe("free");
    lock.start(1, 100, 100, true);
    expect(lock.move(2, 200, 100)).toBe("free");
    expect(lock.move(1, 101, 101)).toBe("pending");
  });

  test("end keeps the decided axis for the same release; the next start or clear forgets it", () => {
    const lock = new AxisLock();
    lock.start(1, 0, 0, true);
    lock.move(1, 0, 20);
    lock.end();
    expect(lock.axis).toBe("y");
    lock.start(1, 0, 0, false);
    expect(lock.axis).toBeNull();
    lock.start(1, 0, 0, true);
    lock.end();
    expect(lock.move(1, 0, 30)).toBe("free");
    lock.clear();
    expect(lock.axis).toBeNull();
  });
});
