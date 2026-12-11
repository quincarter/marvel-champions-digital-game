import { describe, expect, it } from "vitest";
import { routeSeatPress } from "./seat-press.js";

const held = new Set(["h1", "h3"]);

describe("routeSeatPress", () => {
  it("sends a reward with the seat the press names, not the first seat I hold", () => {
    expect(routeSeatPress(held, { type: "reward", seat: "h3", cardId: "c1", included: false })).toEqual({
      kind: "send",
      seat: "h3",
      edit: "reward",
      payload: { cardId: "c1", included: false },
    });
  });

  it("sends a freeze with its seat", () => {
    expect(routeSeatPress(held, { type: "edit", seat: "h3", kind: "freeze", hero: "" })).toEqual({
      kind: "send",
      seat: "h3",
      edit: "freeze",
    });
  });

  it("opens the picker for the named seat, carrying the hero only for a switch", () => {
    expect(routeSeatPress(held, { type: "edit", seat: "h1", kind: "deck", hero: "" })).toEqual({
      kind: "picker",
      seat: "h1",
      edit: "deck",
    });
    expect(routeSeatPress(held, { type: "edit", seat: "h3", kind: "switch", hero: "x" })).toEqual({
      kind: "picker",
      seat: "h3",
      edit: "switch",
      hero: "x",
    });
  });

  it("drops a press for a seat I do not hold", () => {
    expect(routeSeatPress(held, { type: "reward", seat: "h2", cardId: "c1", included: true })).toBeNull();
    expect(routeSeatPress(held, { type: "edit", seat: "h2", kind: "freeze", hero: "" })).toBeNull();
    expect(routeSeatPress(new Set(), { type: "edit", seat: "h1", kind: "deck", hero: "" })).toBeNull();
  });
});
