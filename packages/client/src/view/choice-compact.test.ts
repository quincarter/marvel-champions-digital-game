import { describe, expect, test } from "vitest";
import { tileGrid, usualDockHeight } from "./choice-compact.js";

describe("the compact docked sheet", () => {
  const usual = usualDockHeight({ stackedSeat: false, sourceHeight: 94, options: 2 });

  test("takes over the collapsed phone panel, and leaves a dock that already shows the choices alone", () => {
    // Dock heights measured in the game: the two that squeezed at 375x667 and 412x720, then two that did not.
    expect([236, 260].map((height) => height < usual)).toEqual([true, true]);
    expect([374, 416].map((height) => height < usual)).toEqual([false, false]);
  });

  test("lays options two to a row and scrolls rows that outrun the area", () => {
    const grid = tileGrid({ x: 0, y: 0, width: 400, height: 100 }, [48, 48, 48, 48, 48], 2);
    expect(grid.rowOf).toEqual([0, 0, 1, 1, 2]);
    expect(grid.scrolls).toBe(true);
    expect(grid.slots[1]!.x + grid.slots[1]!.width).toBeLessThanOrEqual(390);
    expect(tileGrid({ x: 0, y: 0, width: 400, height: 100 }, [48, 48], 2).scrolls).toBe(false);
  });
});
