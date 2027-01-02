import { describe, expect, it } from "vitest";
import { smallTableLie, layGroup, type GroupLie } from "./card-group.js";
import { withStackFront } from "./stack-front.js";

const shape = { count: 7, front: 3, aspect: 5 / 7, numbered: false, readable: 76, opened: false };
const phone = { x: 10, y: 20, width: 190, height: 105 };
const wide = { x: 10, y: 20, width: 400, height: 250 };
const frontOf = (lie: GroupLie) => lie.cards.find((card) => card.front)!;

describe("the front card of a closed stack", () => {
  it("is a cut of its art or the whole card, by its size, where the player leaves it", () => {
    expect(frontOf(withStackFront(smallTableLie(phone, shape), "auto", 5 / 7)).look).toBe("tile");
    expect(frontOf(withStackFront(layGroup(wide, { ...shape, stacked: true }), "auto", 5 / 7)).look).toBe("whole");
  });

  it("is its art on every table for a player who asked for that", () => {
    const lie = withStackFront(layGroup(wide, { ...shape, stacked: true }), "art", 5 / 7);
    expect(frontOf(lie).look).toBe("tile");
    expect(lie.cards.filter((card) => card.look === "strip")).toHaveLength(6);
  });

  it("is the whole card in a phone's wide stack, card shaped, with every other card still beside it", () => {
    for (let front = 0; front < shape.count; front += 1) {
      const lie = withStackFront(smallTableLie(phone, { ...shape, front }), "card", 5 / 7);
      const { rect, look } = frontOf(lie);
      expect(look).toBe("whole");
      expect(rect.width / rect.height).toBeCloseTo(5 / 7, 1);
      // Side by side from the left, none under another and none outside the place.
      let x = phone.x;
      for (const { shown } of lie.cards) {
        expect(shown.x).toBeCloseTo(x);
        x += shown.width;
      }
      expect(x).toBeLessThanOrEqual(phone.x + phone.width);
    }
  });

  it("is wider than each card beside it in a low stack", () => {
    const low = { x: 0, y: 0, width: 190, height: 68 };
    const lie = withStackFront(smallTableLie(low, { ...shape, count: 3, front: 0 }), "card", 5 / 7);
    const front = frontOf(lie);
    expect(front.look).toBe("whole");
    for (const card of lie.cards) if (card !== front) expect(card.shown.width).toBeLessThan(front.shown.width);
  });

  it("stays as it was where its whole card would not be drawn", () => {
    const lie = smallTableLie(phone, shape);
    const asked: number[] = [];
    const none = (index: number, rect: { width: number }): boolean => asked.push(index, rect.width) < 0;
    expect(withStackFront(lie, "card", 5 / 7, none)).toBe(lie);
    expect(asked).toEqual([3, 75]);
  });

  it("changes nothing that is not a stack", () => {
    const lie = layGroup(wide, { ...shape, count: 2, front: 0 });
    expect(lie.mode).toBe("whole");
    expect(withStackFront(lie, "art", 5 / 7)).toBe(lie);
  });
});
