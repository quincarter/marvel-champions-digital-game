import { describe, expect, it } from "vitest";
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { cardsChangedBetween, cardsTouchedBy } from "./cards-touched.js";

const id = (value: string): InstanceId => value as InstanceId;
const known = new Set(["i1", "i2", "i3", "i4", "i5"]);
const isCard = (value: string): boolean => known.has(value);

describe("cardsTouchedBy", () => {
  it("finds cards under any field name, in the order the events name them, once each", () => {
    const events: readonly GameEvent[] = [
      { type: "countersMoved", from: id("i2"), to: id("i1") } as GameEvent,
      { type: "cardsSwapped", outgoing: id("i3"), incoming: id("i4") } as GameEvent,
      { type: "engagementRotated", moves: [{ instanceId: id("i5"), from: "p1", to: "p2" }] } as unknown as GameEvent,
      { type: "cardExhausted", instanceId: id("i2") },
    ];
    expect(cardsTouchedBy(events, isCard)).toEqual(["i2", "i1", "i3", "i4", "i5"]);
  });

  it("passes over cards only offered", () => {
    const events = [
      { type: "windowOpened", candidates: [{ instanceId: id("i1"), abilityId: "a", forced: false }] },
      { type: "choiceRequested", choice: { options: [{ ref: { instanceId: id("i3") } }] } },
      { type: "choiceFoundNothing", blocked: [{ schemeInstanceId: id("i4"), sources: [id("i5")] }] },
      { type: "cardExhausted", instanceId: id("i2") },
    ] as unknown as GameEvent[];
    expect(cardsTouchedBy(events, isCard)).toEqual(["i2"]);
  });

  it("finds the discarded cards of a settled cost", () => {
    const event = { type: "encounterLookCostSettled", lookedAt: [id("i1")], discarded: [id("i3")] };
    expect(cardsTouchedBy([event as unknown as GameEvent], isCard)).toEqual(["i1", "i3"]);
  });
});

describe("cardsChangedBetween", () => {
  const state = (instances: Record<string, object>): GameState => ({ instances }) as unknown as GameState;

  it("names the cards that differ or are new, not those only copied", () => {
    const before = state({ i1: { exhausted: false }, i2: { damage: 0 } });
    const after = state({ i1: { exhausted: true }, i2: { damage: 0 }, i3: {} });
    expect(cardsChangedBetween(before, after)).toEqual(["i1", "i3"]);
  });
});
