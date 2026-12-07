import { describe, expect, it } from "vitest";
import type { GameEvent } from "./events.js";
import type { CardId } from "@mc/content";
import type { InstanceId, PlayerId } from "./ids.js";
import { withoutAbandonedPlays } from "./plays-made.js";

const P1 = "p1" as PlayerId;
const played = (id: string): GameEvent => ({
  type: "cardPlayed",
  playerId: P1,
  instanceId: id as InstanceId,
  cardId: "card" as CardId,
  resourcesPaid: 0,
  paid: { physical: 0, mental: 0, energy: 0, wild: 0 },
});
const unpaid = (id: string): GameEvent => ({ type: "playCostNotPaid", playerId: P1, instanceId: id as InstanceId });
const round: GameEvent = { type: "roundStarted", round: 2 };

describe("withoutAbandonedPlays (#1235)", () => {
  it("drops the cardPlayed each playCostNotPaid abandons, and only that one", () => {
    const events = [played("a"), played("b"), round, unpaid("a")];
    expect(withoutAbandonedPlays(events)).toEqual([played("b"), round, unpaid("a")]);
  });

  it("drops the latest earlier play of the card: a card played again after an abandoned play keeps that play", () => {
    const events = [played("a"), unpaid("a"), played("a")];
    expect(withoutAbandonedPlays(events)).toEqual([unpaid("a"), played("a")]);
    const twice = [played("a"), played("a"), unpaid("a")];
    expect(withoutAbandonedPlays(twice)).toEqual([played("a"), unpaid("a")]);
  });

  it("leaves a log with no abandoned play as it is, and drops nothing for a play logged in an earlier batch", () => {
    expect(withoutAbandonedPlays([played("a"), round])).toEqual([played("a"), round]);
    expect(withoutAbandonedPlays([round, unpaid("a")])).toEqual([round, unpaid("a")]);
  });
});
