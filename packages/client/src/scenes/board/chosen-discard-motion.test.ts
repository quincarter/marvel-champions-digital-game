import type { GameEvent } from "@mc/engine";
import type Phaser from "phaser";
import { expect, it, vi } from "vitest";
import type { BoardModel } from "../../view/board-model.js";
import { ChosenDiscardMotion } from "./chosen-discard-motion.js";

vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

const model = (count: number): BoardModel =>
  ({
    perspectiveId: "p1",
    myPiles: { deck: 5, discard: count },
    myDiscard: Array.from({ length: count }, (_, i) => `c${i}`),
    myDiscardTop: count ? `top${count}` : null,
  }) as unknown as BoardModel;

const events = [
  { type: "choiceResolved", choiceId: "x", playerId: "p1", selectedOptionIds: ["a"] },
  {
    type: "cardMoved",
    instanceId: "a",
    cardId: "c",
    from: { kind: "playArea", playerId: "p1" },
    to: { kind: "discard", playerId: "p1" },
  },
] as unknown as GameEvent[];

it("keeps the discard pile as it was while the picked card is on its way, only on a table of loose cards", () => {
  const motion = new ChosenDiscardMotion({ time: { now: 0 } } as unknown as Phaser.Scene);
  motion.heldModel(model(0), true);
  motion.land(events, new Set());
  const shown = motion.heldModel(model(1), true);
  expect([shown.myPiles.discard, shown.myDiscardTop]).toEqual([0, null]);
  expect(motion.heldModel(model(1), false).myPiles.discard).toBe(1);
  motion.clear();
  expect(motion.heldModel(model(1), true).myPiles.discard).toBe(1);
});
