/**
 * Attack in an ally's block (#1827): the ✕ says nobody can use the power, so it goes while another character still can,
 * whatever status the named ally has.
 */
import { describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../view/board-model.js";
import type { BoardDrawContext } from "./context.js";

const labels = vi.hoisted(() => [] as string[]);

vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: true } }) }));
vi.mock("../../ui/glyph-hints.js", () => ({ GlyphHints: class {}, specsForShortcuts: () => null }));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "#000", textStyle: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  McButton: class {
    constructor(_scene: unknown, options: { label: string }) {
      labels.push(options.label);
    }
  },
  fitText() {},
}));

const { drawBasicButton } = await import("./basic-button.js");

/** The label on Attack, named for a stunned ally, given who could attack (`true`: a status would replace it). */
function attackLabel(cancelled: readonly boolean[]): string {
  const ctx = {
    scene: {},
    marks: { basics: [{ action: "attack", enabled: true }] },
    controller: { selection: { kind: "idle" }, formSourcesFor: () => [], powerCancelledFor: () => cancelled },
    frame: { focusRects: new Map(), buttons: [] },
    hints: { custom() {} },
    zones: { hand: { x: 0, y: 0, width: 300, height: 100 } },
    looseCards: true,
    cornerGlyphs: false,
  };
  labels.length = 0;
  drawBasicButton(
    ctx as unknown as BoardDrawContext,
    { me: { disabledActions: [] } } as unknown as BoardModel,
    "attack",
    {
      cell: { x: 0, y: 0, width: 80, height: 60 },
      home: { x: 0, y: 0, width: 200, height: 60 },
      stacked: false,
      ally: { disabledActions: ["attack"], reason: null },
      paint: () => () => {},
    },
  );
  return labels[0]!;
}

describe("the ✕ on an ally's Attack", () => {
  it("is there when the stunned ally is the only one who could", () => {
    expect(attackLabel([true])).toContain("✕");
  });

  it("is not there while another character can attack", () => {
    expect(attackLabel([true, false])).not.toContain("✕");
  });
});
