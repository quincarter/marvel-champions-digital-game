import type { GameEvent } from "@mc/engine";
import { expect, it } from "vitest";
import { CHOSEN_DISCARD, chosenDiscardsOf, discardPose, stampPose } from "./chosen-discard.js";

const pile = { kind: "discard", playerId: "p1" };
const moved = (instanceId: string, from: string, to: object = pile): GameEvent =>
  ({ type: "cardMoved", instanceId, cardId: "c", from: { kind: from, playerId: "p1" }, to }) as unknown as GameEvent;
const chose = (...ids: string[]): GameEvent =>
  ({ type: "choiceResolved", choiceId: "x", playerId: "p1", selectedOptionIds: ids }) as unknown as GameEvent;

it("takes only a chosen card that leaves play for a discard pile", () => {
  const events = [
    chose("picked", "fallen", "paid"),
    moved("picked", "playArea"),
    moved("unpicked", "playArea"),
    moved("paid", "hand"),
    moved("fallen", "playArea"),
    { type: "characterDefeated", instanceId: "fallen" } as unknown as GameEvent,
  ];
  expect(chosenDiscardsOf(events).map((one) => one.instanceId)).toEqual(["picked"]);
});

it("holds the card up, then flies it to the pile and stamps it", () => {
  expect(discardPose(0)).toEqual({ up: 0, away: 0 });
  expect(discardPose(800)).toEqual({ up: 1, away: 0 });
  expect(discardPose(1400)!.away).toBeGreaterThan(0.3);
  expect(discardPose(CHOSEN_DISCARD.pileAt)).toBeNull();
  expect(stampPose(1200)).toBeNull();
  expect(stampPose(1600)).toEqual({ scale: 1, angle: -4, alpha: 1 });
  expect(stampPose(CHOSEN_DISCARD.total)).toBeNull();
});
