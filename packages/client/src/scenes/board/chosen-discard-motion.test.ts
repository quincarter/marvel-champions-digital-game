import type { GameEvent } from "@mc/engine";
import type Phaser from "phaser";
import { beforeEach, expect, it, vi } from "vitest";
import type { BoardModel } from "../../view/board-model.js";
import { ChosenDiscardMotion } from "./chosen-discard-motion.js";
import type { TableChangeView } from "./table-change-motion.js";

const session = vi.hoisted(() => ({ game: {} as object | null, at: "discard" as string }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false }, store: { state: { game: session.game } } }),
}));
vi.mock("../../view/table-game.js", () => ({ tableGame: (live: unknown) => live }));
vi.mock("@mc/engine", async (actual) => ({ ...(await actual<object>()), locateCard: () => ({ kind: session.at }) }));

beforeEach(() => (session.at = "discard"));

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

function landed() {
  const waits: number[] = [];
  const scene = { time: { now: 0, delayedCall: (ms: number) => (waits.push(ms), { remove: () => {} }) } };
  const motion = new ChosenDiscardMotion(scene as unknown as Phaser.Scene);
  motion.heldModel(model(0), true);
  motion.land(events, new Set());
  const view = (visible: boolean) =>
    ({ layout: { looseCards: true }, frame: { hitRects: new Map() }, visible, redraw: () => {} }) as unknown;
  const draw = (visible: boolean) => motion.draw(view(visible) as TableChangeView);
  return { motion, draw, waits };
}

it("keeps the discard pile as it was while the picked card is on its way, only on a table of loose cards", () => {
  const { motion } = landed();
  const shown = motion.heldModel(model(1), true);
  expect([shown.myPiles.discard, shown.myDiscardTop]).toEqual([0, null]);
  expect(motion.heldModel(model(1), false).myPiles.discard).toBe(1);
  motion.clear();
  expect(motion.heldModel(model(1), true).myPiles.discard).toBe(1);
});

it("drops a card already shuffled out of its pile, so it holds no pile and no later card", () => {
  const { motion, draw } = landed();
  session.at = "deck";
  draw(true);
  expect(motion.has("a" as never)).toBe(false);
  expect(motion.heldModel(model(1), true).myPiles.discard).toBe(1);
});

it("looks again while something covers the table", () => {
  const { motion, draw, waits } = landed();
  draw(false);
  expect(waits).toEqual([400]);
  expect(motion.has("a" as never)).toBe(true);
});

it("ends at a press, with the pile as it now is", () => {
  const { motion } = landed();
  expect(motion.finish()).toBe(true);
  expect(motion.heldModel(model(1), true).myPiles.discard).toBe(1);
  expect(motion.finish()).toBe(false);
});
