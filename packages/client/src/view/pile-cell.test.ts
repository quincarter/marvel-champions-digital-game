import { describe, expect, test } from "vitest";
import type { GameState } from "@mc/engine";
import { pileCellView } from "./pile-cell.js";

const id = (value: string) => value as never;

function stateWith(faceup: boolean, tucked: boolean): GameState {
  return {
    cardPool: { crane: { id: "crane", name: "Crane Daughter", type: "minion", sides: [] } },
    villains: [],
    instances: {
      host: { instanceId: "host", cardId: "crane", faceup: true, tucked: tucked ? ["card"] : [] },
      card: { instanceId: "card", cardId: "crane", faceup },
    },
  } as unknown as GameState;
}

describe("pileCellView", () => {
  test("a card tucked facedown is neither named nor drawn", () => {
    expect(pileCellView(stateWith(false, true), id("card"))).toEqual({ revealed: false, name: "Facedown card" });
  });
  test("a card tucked faceup is named", () => {
    expect(pileCellView(stateWith(true, true), id("card")).revealed).toBe(true);
  });
  test("a card put facedown into a scenario area is neither named nor drawn", () => {
    const state = { ...stateWith(false, false), scenarioAreas: { Damnation: [id("card")] } };
    expect(pileCellView(state, id("card")).revealed).toBe(false);
  });
  test("a facedown flag outside any tuck does not hide a discard", () => {
    expect(pileCellView(stateWith(false, false), id("card")).revealed).toBe(true);
  });
});
