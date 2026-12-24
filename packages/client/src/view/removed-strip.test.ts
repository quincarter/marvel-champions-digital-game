import { describe, expect, test } from "vitest";
import { REMOVED_MIN_CARD_W, removedRow } from "./removed-strip.js";

/** The room and card height an iPhone SE's strip has. */
const ROOM = 347;
const HEIGHT = 128;

describe("the removed-card strip's row (issue #1655)", () => {
  test("one card shows at full size with no tile", () => {
    const row = removedRow(1, ROOM, HEIGHT);
    expect(row.cardHeight).toBeGreaterThan(HEIGHT - 4);
    expect(row.more).toBeNull();
  });

  test.each([2, 5, 7, 8, 17, 60])("%i cards stay readable, inside the room, and all accounted for", (count) => {
    const row = removedRow(count, ROOM, HEIGHT);
    expect(row.cardWidth).toBeGreaterThanOrEqual(REMOVED_MIN_CARD_W);
    expect(row.width).toBeLessThanOrEqual(ROOM);
    expect(row.cards.length + (row.more?.count ?? 0)).toBe(count);
    expect(row.more === null || row.more.count > 0).toBe(true);
  });
});
