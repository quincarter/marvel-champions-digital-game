import { describe, expect, it, vi } from "vitest";
import type { Rect } from "../../view/layout.js";

const made: { label: string; kind: string; enabled: boolean }[] = [];

vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../ui/widgets.js", () => ({
  McButton: class {
    constructor(_scene: unknown, options: { label: string; kind: string; enabled: boolean }) {
      made.push(options);
    }
  },
}));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("./basic-button.js", () => ({
  barHintOptions: () => ({}),
  drawBasicButton: () => {},
  drawWhyLine: () => null,
}));
const seats: { offTurnSeat: string | null; peekSeat: string | null } = { offTurnSeat: null, peekSeat: null };
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: seats } }) }));

const { drawActionBar } = await import("./action-bar.js");

const drawn = (change: { waitingOnTurn?: boolean; kind?: string; promptBox?: Rect }) => {
  made.length = 0;
  const ctx = {
    scene: { add: { graphics: () => ({ fillStyle: () => ({ fillRect: () => {} }) }) } },
    controller: {
      selection: { kind: change.kind ?? "idle" },
      undoOffer: () => (change.kind ? { kind: "available" } : null),
      setUndoHover: () => {},
    },
    marks: { basics: [{ action: "endTurn", enabled: true }] },
    frame: { promptBox: change.promptBox ?? null, focusRects: new Map<string, Rect>(), buttons: [] },
    hints: { button: () => {} },
    looseCards: true,
    waitingOnTurn: change.waitingOnTurn ?? false,
  };
  drawActionBar(ctx as never, { x: 0, y: 0, width: 360, height: 60 }, {} as never, { powersElsewhere: true });
  return { buttons: [...made], stops: [...ctx.frame.focusRects.keys()] };
};
const endTurnOn = (waitingOnTurn: boolean) => drawn({ waitingOnTurn }).buttons.at(-1)!;

describe("End turn while a teammate has the turn", () => {
  it("is a gray Waiting that cannot be pressed", () => {
    expect(endTurnOn(false)).toMatchObject({ label: "End turn", kind: "primary", enabled: true });
    expect(endTurnOn(true)).toMatchObject({ label: "Waiting", kind: "onInk", enabled: false });
  });
});

describe("End turn while a played card's target is picked", () => {
  it("is grey, no stop and alone where the box stands clear of it", () => {
    const { buttons, stops } = drawn({ kind: "targeting", promptBox: { x: -300, y: 0, width: 300, height: 60 } });
    expect(buttons).toMatchObject([{ label: "End turn", enabled: false }]);
    expect(stops).toEqual([]);
  });

  it("is not there for a card played off turn, nor is that seat's Back, which would strand the pick", () => {
    seats.offTurnSeat = "p2";
    const { buttons } = drawn({ kind: "targeting", promptBox: { x: -300, y: 0, width: 300, height: 60 } });
    seats.offTurnSeat = null;
    expect(buttons).toEqual([]);
  });

  it("is not drawn under a box that covers it", () => {
    for (const width of [340, 360])
      expect(drawn({ kind: "targeting", promptBox: { x: 0, y: 0, width, height: 60 } }).buttons).toEqual([]);
  });
});
