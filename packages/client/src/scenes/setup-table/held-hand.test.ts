import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { emptyFrame, type BoardDrawContext } from "../board/context.js";
import { drawHeldHand, type HeldHandDraw } from "./held-hand.js";

const drawn = vi.hoisted(() => [] as string[]);
vi.mock("./held-card.js", () => ({
  drawHeldCard: (_scene: unknown, _art: unknown, _rect: unknown, card: { instanceId: string }) =>
    void drawn.push(card.instanceId),
  drawHeldPanel: () => undefined,
}));
vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../ui/hold-target.js", () => ({ bindDragSurface: () => undefined }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => undefined }));
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  fitText: () => undefined,
  fitWrapped: () => undefined,
  McButton: class {},
}));
vi.mock("../board/selection.js", () => ({ focusKey: (at: { instanceId: string }) => at.instanceId }));

/** A game object that takes any call and answers itself. */
const object = (): unknown => {
  const self: unknown = new Proxy({} as Record<string, unknown>, {
    get: (_, key) => (key === "width" || key === "height" || key === "displayHeight" ? 10 : () => self),
  });
  return self;
};

describe("a card still on its way to the hand held large", () => {
  it("keeps its slot and rects and shows no face, as in the fan", () => {
    const tapped: string[] = [];
    const frame = emptyFrame();
    const ctx = {
      scene: {
        add: { zone: object, container: object, text: object },
        make: { graphics: object },
        children: { list: [] },
      },
      frame,
      motion: { isArriving: (id: string) => id === "new" },
      makeTapTarget: (_rect: unknown, id: string) => void tapped.push(id),
      cardScale: 1,
    } as unknown as BoardDrawContext;
    const viewport = { x: 0, y: 0, width: 1440, height: 900 };
    drawHeldHand(ctx, {
      title: "",
      words: "",
      refused: null,
      lift: {
        tag: "",
        blocked: new Map(),
        source: null,
        confirm: { label: "", enabled: false, onClick: () => undefined },
        decline: null,
        back: null,
        peek: null,
        placed: () => undefined,
      },
      cards: ["old", "new"].map((instanceId) => ({ instanceId })) as unknown as HeldHandDraw["cards"],
      picked: new Set(),
      viewport,
      hero: null,
      piles: null,
      sides: null,
      inSight: [],
      inSightIfRoom: [],
      scroll: { release: () => undefined, measure: () => undefined, attach: () => undefined, scrollX: 0 } as never,
      from: new Map(),
      still: true,
      moved: () => undefined,
    });
    expect(drawn).toEqual(["old"]);
    expect(tapped).toEqual(["old"]);
    const id = "new" as InstanceId;
    expect(frame.hitRects.has(id)).toBe(true);
    expect(frame.focusRects.has("new")).toBe(true);
    expect([...frame.heldArriving]).toEqual([id]);
  });
});
