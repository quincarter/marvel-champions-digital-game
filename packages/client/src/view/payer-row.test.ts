import { describe, expect, it } from "vitest";
import { payerOrder, payerRow, payersBesideWords } from "./payer-row.js";

const source = (instanceId: string, kind: "handCard" | "resourceAbility") => ({ instanceId, kind });

describe("payerOrder", () => {
  it("puts the identity first, then cards in play, then the hand, each in the engine's order", () => {
    const sources = [
      source("a", "handCard"),
      source("aunt", "resourceAbility"),
      source("peter", "resourceAbility"),
      source("b", "handCard"),
    ];
    const order = payerOrder(sources, (each) => each.instanceId === "peter").map((each) => each.instanceId);
    expect(order).toEqual(["peter", "aunt", "a", "b"]);
  });
});

describe("payerRow", () => {
  it.each([
    [396, 1],
    [396, 7],
    [376, 12],
    [200, 9],
  ])("keeps %i px of %i cards inside the width, none under a finger's width or over another", (width, count) => {
    const { slots, height } = payerRow(width, count);
    expect(slots).toHaveLength(count);
    for (const [index, slot] of slots.entries()) {
      expect(slot.width).toBeGreaterThanOrEqual(44);
      expect(slot.x + slot.width).toBeLessThanOrEqual(width);
      expect(slot.y + slot.height).toBeLessThanOrEqual(height);
      for (const other of slots.slice(index + 1))
        expect(other.y >= slot.y + slot.height || other.x >= slot.x + slot.width).toBe(true);
    }
  });

  it("takes no room with nothing to pay with", () => {
    expect(payerRow(396, 0)).toEqual({ height: 0, slots: [] });
  });
});

describe("the cards beside a low box's words", () => {
  it("always leaves room for one, the identity, and for more only in a wider box", () => {
    expect(payersBesideWords(140)).toBe(1);
    expect(payersBesideWords(240)).toBe(2);
  });
});
