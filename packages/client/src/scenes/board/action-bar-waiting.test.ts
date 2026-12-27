import { describe, expect, it, vi } from "vitest";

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
vi.mock("../../session.js", () => ({
  appSession: () => ({ store: { state: { offTurnSeat: null, peekSeat: null } } }),
}));

const { drawActionBar } = await import("./action-bar.js");

const endTurnOn = (waitingOnTurn: boolean) => {
  made.length = 0;
  const ctx = {
    scene: { add: { graphics: () => ({ fillStyle: () => ({ fillRect: () => {} }) }) } },
    controller: { selection: { kind: "idle" }, undoOffer: () => null, setUndoHover: () => {} },
    marks: { basics: [{ action: "endTurn", enabled: true }] },
    frame: { promptBox: null, focusRects: new Map(), buttons: [] },
    hints: { button: () => {} },
    looseCards: true,
    waitingOnTurn,
  };
  drawActionBar(ctx as never, { x: 0, y: 0, width: 360, height: 60 }, {} as never, { powersElsewhere: true });
  return made[0]!;
};

describe("End turn while a teammate has the turn", () => {
  it("is a gray Waiting that cannot be pressed", () => {
    expect(endTurnOn(false)).toMatchObject({ label: "End turn", kind: "primary", enabled: true });
    expect(endTurnOn(true)).toMatchObject({ label: "Waiting", kind: "onInk", enabled: false });
  });
});
