import type { GameEvent, GameState } from "@mc/engine";
import type Phaser from "phaser";
import { beforeEach, expect, it, vi } from "vitest";
import type { BoardModel } from "../../view/board-model.js";
import { CHOSEN_DISCARD } from "../../view/chosen-discard.js";
import { planVillainMotion, withoutDefeats } from "../../view/loose-villain-motion.js";
import { ChosenDiscardMotion } from "./chosen-discard-motion.js";
import { TableChangeMotion, type TableChangeView } from "./table-change-motion.js";

const session = vi.hoisted(() => ({ game: {} as object | null, at: "discard" as string, reducedMotion: false }));
// What the table's other changes draw with: none of it is drawn here, and it brings Phaser with it.
vi.mock("../../ui/exhibit-case.js", () => ({}));
vi.mock("./scenery/museum-mount.js", () => ({}));
vi.mock("../../ui/card-hover-preview.js", () => ({}));
vi.mock("../../ui/tap.js", () => ({}));
vi.mock("../../ui/widgets.js", () => ({}));
vi.mock("../../session.js", () => ({
  appSession: () => ({
    settings: { reducedMotion: session.reducedMotion },
    store: { state: { game: session.game } },
  }),
}));
vi.mock("../../view/table-game.js", () => ({ tableGame: (live: unknown) => live }));
vi.mock("@mc/engine", async (actual) => ({ ...(await actual<object>()), locateCard: () => ({ kind: session.at }) }));
vi.mock("../../art/card-art.js", () => ({ cardArt: () => ({ request: () => null }), drawArt: () => null }));
vi.mock("../../ui/card-frame.js", () => ({ fillCardShape: () => {}, strokeCardShape: () => {} }));
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../view/names-shown.js", () => ({ cardName: () => "Card" }));
vi.mock("../../view/board-model.js", () => ({ attachmentArt: () => null }));

beforeEach(() => Object.assign(session, { at: "discard", reducedMotion: false }));

const model = (...discard: string[]): BoardModel =>
  ({
    perspectiveId: "p1",
    myPiles: { deck: 5, discard: discard.length },
    myDiscard: discard,
    myDiscardTop: discard[0] ?? null,
    encounterPiles: { deck: 9, discard: 0 },
    encounterDiscard: [],
  }) as unknown as BoardModel;

const picked = (...ids: string[]) =>
  ids.flatMap((id) => [
    { type: "choiceResolved", choiceId: id, playerId: "p1", selectedOptionIds: [id] },
    {
      type: "cardMoved",
      instanceId: id,
      cardId: id,
      from: { kind: "playArea", playerId: "p1" },
      to: { kind: "discard", playerId: "p1" },
    },
  ]) as unknown as GameEvent[];

/** An object that takes any drawing call and hands itself back. */
function thing(): unknown {
  const target: Record<string, unknown> = { active: true, width: 80, height: 24 };
  const self: unknown = new Proxy(target, { get: (on, key) => (key in on ? on[key as string] : () => self) });
  return self;
}

function table(...ids: string[]) {
  const waits: { ms: number; run: () => void }[] = [];
  const pointer = { isDown: false };
  const redraw = vi.fn();
  const flag = { moving: false };
  const scene = {
    time: { now: 1, delayedCall: (ms: number, run: () => void) => (waits.push({ ms, run }), { remove: () => {} }) },
    tweens: { addCounter: () => ({ remove: () => {} }) },
    add: { graphics: thing, text: thing, container: thing },
    input: { activePointer: pointer },
  };
  const motion = new ChosenDiscardMotion(scene as unknown as Phaser.Scene);
  motion.land(picked(...ids), new Set());
  const rect = { x: 0, y: 0, width: 100, height: 140 };
  const draw = (visible: boolean) =>
    motion.draw({
      layout: { looseCards: true, viewport: { ...rect, width: 1440, height: 900 }, zones: { hand: rect } },
      frame: { hitRects: new Map(), pileRects: new Map(), seatViewRects: new Map() },
      seat: "p1",
      visible,
      redraw,
      moving: () => flag.moving,
    } as unknown as TableChangeView);
  const shown = (...pile: string[]) => motion.heldModel(model(...pile), true, (left) => (left[0] ?? null) as never);
  return { motion, draw, waits, scene, pointer, redraw, shown, flag };
}

const has = (motion: ChosenDiscardMotion, id: string) => motion.has(id as never);

it("holds back only the cards still on their way, so the pile takes each as it lands", () => {
  const { draw, scene, shown } = table("a", "b");
  // Something else discarded meanwhile shows at once.
  const both = shown("c", "b", "a", "old");
  expect([both.myDiscard, both.myPiles.discard, both.myDiscardTop]).toEqual([["c", "old"], 2, "c"]);
  draw(true);
  scene.time.now += CHOSEN_DISCARD.pileAt;
  expect(shown("b", "a", "old").myDiscard).toEqual(["a", "old"]);
});

it("holds nothing on a table without loose cards, or once reduced motion is switched on", () => {
  const { motion, draw } = table("a");
  expect(motion.heldModel(model("a"), false, () => null).myDiscard).toEqual(["a"]);
  session.reducedMotion = true;
  expect(motion.heldModel(model("a"), true, () => null).myDiscard).toEqual(["a"]);
  draw(true);
  expect(has(motion, "a")).toBe(false);
});

it("drops a card already shuffled out of its pile, so no later card waits on it", () => {
  const { motion, draw } = table("a");
  session.at = "deck";
  draw(true);
  expect(has(motion, "a")).toBe(false);
});

it("looks again while something covers the table, and keeps the card through a press", () => {
  const { motion, draw, waits } = table("a");
  draw(false);
  expect(waits.map((wait) => wait.ms)).toEqual([400]);
  expect(motion.finish()).toBe(false);
  expect(has(motion, "a")).toBe(true);
});

it("ends the card playing at a press, keeps the next, and draws once the press is let go", () => {
  const { motion, draw, waits, pointer, redraw, shown } = table("a", "b");
  draw(true);
  waits.length = 0;
  pointer.isDown = true;
  expect(motion.finish()).toBe(true);
  expect([has(motion, "a"), has(motion, "b")]).toEqual([false, true]);
  expect(shown("b", "a").myDiscard).toEqual(["a"]);
  waits.shift()!.run();
  expect(redraw).not.toHaveBeenCalled();
  pointer.isDown = false;
  waits.shift()!.run();
  expect(redraw).toHaveBeenCalledTimes(1);
});

it("replays none of the picks in a resumed or reconnected game's past commands", () => {
  const changes = new TableChangeMotion({} as unknown as Phaser.Scene);
  changes.catchUp([...picked("a"), ...picked("b")], {} as GameState);
  expect([has(changes.chosen, "a"), has(changes.chosen, "b")]).toEqual([false, false]);
});

/** Draws one card picked into `owner`'s discard pile, `ms` in, and says where the card and the stamp were put. */
function drawnTo(owner: string, seatViewRects: ReadonlyMap<string, unknown>, ms: number) {
  const made: Record<string, unknown[][]>[] = [];
  /** A container that remembers where it was put. */
  const container = (x = 0, y = 0) => {
    const calls: Record<string, unknown[][]> = { setPosition: [[x, y]] };
    made.push(calls);
    const self: unknown = new Proxy(
      { active: true },
      {
        get: (on, key: string) =>
          key in on ? on[key as "active"] : (...args: unknown[]) => ((calls[key] ??= []).push(args), self),
      },
    );
    return self;
  };
  const scene = {
    time: { now: 1, delayedCall: () => ({ remove: () => {} }) },
    tweens: { addCounter: () => ({ remove: () => {} }) },
    add: { graphics: thing, text: thing, container },
  };
  const motion = new ChosenDiscardMotion(scene as unknown as Phaser.Scene);
  const events = picked("a").map((event) =>
    event.type === "cardMoved" ? { ...event, to: { kind: "discard", playerId: owner } } : event,
  );
  motion.land(events as GameEvent[], new Set());
  const at = (x: number, y: number) => ({ x, y, width: 100, height: 140 });
  const view = {
    layout: { looseCards: true, viewport: { x: 0, y: 0, width: 1440, height: 900 }, zones: { hand: at(600, 700) } },
    frame: { hitRects: new Map(), pileRects: new Map([["discard:p1", at(1300, 600)]]), seatViewRects },
    seat: "p1",
    visible: true,
    redraw: () => {},
  } as unknown as TableChangeView;
  motion.draw(view);
  made.length = 0;
  scene.time.now += ms;
  motion.draw(view);
  const [card, stamp] = made;
  return {
    card: card!.setVisible!.at(-1)![0] ? card!.setPosition!.at(-1) : null,
    stamp: stamp!.setPosition![0],
  };
}

it("flies a teammate's card to their place in the team column, not to your hand or your pile", () => {
  const chip = new Map([["p2", { x: 20, y: 300, width: 60, height: 20 }]]);
  const nearly = drawnTo("p2", chip, CHOSEN_DISCARD.pileAt - 1);
  const [x, y] = nearly.card as number[];
  // Its chip's middle is 50, 310: the frame before it lands it is all but there.
  expect(Math.hypot(x! - 50, y! - 310)).toBeLessThan(20);
  // The stamp is over the chip, kept a little in from the screen's edge.
  expect((nearly.stamp as number[])[1]).toBe(310);
});

it("holds up a card with nowhere to fly, and stamps it there", () => {
  const held = [720, 900 * 0.42];
  const after = drawnTo("p2", new Map(), CHOSEN_DISCARD.pileAt + 100);
  expect(after.card).toEqual(held);
  expect(after.stamp).toEqual(held);
});

it("leaves a picked ally out of the villain step's defeats, lift and landing sounds and all", () => {
  const { motion } = table("a");
  const step = (...ids: string[]) =>
    planVillainMotion({
      defeated: ids.map((card) => ({ card: card as never, playerId: "p1" as never })),
      activation: null,
      floats: [],
      dealt: [],
      opening: false,
      still: false,
    })!;
  const gone = (card: string) => has(motion, card);
  const own = withoutDefeats(step("a", "b"), gone);
  expect(own.acts).toEqual(step("b").acts);
  expect(own.cues).toEqual(step("b").cues);
  const alone = withoutDefeats(step("a"), gone);
  expect([alone.acts, alone.cues, alone.endAt]).toEqual([[], [], 0]);
  const other = step("b");
  expect(withoutDefeats(other, gone)).toBe(other);
});

it("waits for the command's own motion, is kept through a press, and plays once that is over", () => {
  const { motion, draw, waits, redraw, shown, flag } = table("a");
  flag.moving = true;
  draw(true);
  waits.shift()!.run();
  expect(redraw).not.toHaveBeenCalled();
  expect(motion.finish()).toBe(false);
  expect(shown("a", "old").myDiscard).toEqual(["old"]);
  flag.moving = false;
  waits.shift()!.run();
  expect(redraw).toHaveBeenCalledTimes(1);
  draw(true);
  expect(motion.finish()).toBe(true);
});
