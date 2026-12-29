import { describe, expect, it } from "vitest";
import { EDGE_MIN_STEP, attachmentEdgesLayout } from "./attachment-edges.js";
import type { Rect } from "./layout.js";

const card: Rect = { x: 400, y: 20, width: 198, height: 284 };
const leftRoom = (width: number): Rect => ({ x: card.x - width, y: card.y, width, height: card.height });
const rightRoom = (width: number): Rect => ({ x: card.x + card.width, y: card.y, width, height: card.height });

describe("attachmentEdgesLayout", () => {
  it("accounts for every attachment inside the room, on either side, clear of the host", () => {
    for (const roomOf of [leftRoom, rightRoom])
      for (const width of [22, 45, 90, 200])
        for (const count of [1, 2, 3, 5, 12]) {
          const room = roomOf(width);
          const layout = attachmentEdgesLayout(card, room, count)!;
          const strips = [...layout.edges.map((edge) => edge.strip), ...(layout.more ? [layout.more] : [])];
          expect(layout.more === null).toBe(layout.edges.length === count);
          for (const [index, strip] of strips.entries()) {
            expect(strip.width).toBeGreaterThanOrEqual(EDGE_MIN_STEP);
            expect(strip.x).toBeGreaterThanOrEqual(room.x);
            expect(strip.x + strip.width).toBeLessThanOrEqual(room.x + room.width);
            for (const other of strips.slice(index + 1))
              expect(Math.min(strip.x + strip.width, other.x + other.width)).toBeLessThanOrEqual(
                Math.max(strip.x, other.x),
              );
          }
        }
  });

  it("steps 43px at a 284px card and tightens before it folds any into a count", () => {
    expect(attachmentEdgesLayout(card, leftRoom(90), 2)!.edges[0]!.strip.width).toBe(43);
    const tight = attachmentEdgesLayout(card, leftRoom(90), 3)!;
    expect(tight.more).toBeNull();
    expect(tight.edges[0]!.strip.width).toBe(30);
  });

  it("draws nothing without room for a single strip", () => {
    expect(attachmentEdgesLayout(card, leftRoom(EDGE_MIN_STEP - 1), 2)).toBeNull();
    expect(attachmentEdgesLayout(card, leftRoom(90), 0)).toBeNull();
  });
});
