import { describe, expect, it } from "vitest";
import { dropOffCanvasPresses } from "./off-canvas-presses.js";

/** A window stand-in that records which listeners were removed. */
function fakeWindow(top?: unknown) {
  const removed: [string, EventListener][] = [];
  const added: [string, EventListener][] = [];
  const own = {
    removeEventListener: (type: string, listener: EventListener) => removed.push([type, listener]),
    addEventListener: (type: string, listener: EventListener) => added.push([type, listener]),
  } as unknown as Window & { top: Window | null };
  Object.defineProperty(own, "top", { configurable: true, get: () => (top === undefined ? own : top) });
  return { own, removed, added };
}

describe("dropOffCanvasPresses", () => {
  const onMouseDownWindow: EventListener = () => undefined;
  const onTouchStartWindow: EventListener = () => undefined;

  it("removes Phaser's window mousedown and touchstart, and nothing else", () => {
    const { own, removed } = fakeWindow();
    dropOffCanvasPresses({ mouse: { onMouseDownWindow }, touch: { onTouchStartWindow } }, own);
    expect(removed).toEqual([
      ["mousedown", onMouseDownWindow],
      ["touchstart", onTouchStartWindow],
    ]);
  });

  it("lets Phaser's window mouseup through only while a press that began on the canvas is held", () => {
    const ups: Event[] = [];
    const onMouseUpWindow: EventListener = (event) => ups.push(event);
    const pointer = { isDown: false };
    const { own, removed, added } = fakeWindow();
    dropOffCanvasPresses({ mouse: { onMouseDownWindow, onMouseUpWindow }, mousePointer: pointer }, own);
    expect(removed).toContainEqual(["mouseup", onMouseUpWindow]);
    const [type, wrapped] = added[0]!;
    expect(type).toBe("mouseup");
    const release = new Event("mouseup");
    wrapped(release);
    expect(ups, "a release on a panel after a press on it").toEqual([]);
    pointer.isDown = true;
    wrapped(release);
    expect(ups, "a drag from the canvas released over a panel").toEqual([release]);
  });

  it("also removes them from the top window Phaser listened on in a frame", () => {
    const top = fakeWindow();
    const { own, removed } = fakeWindow(top.own);
    dropOffCanvasPresses({ mouse: { onMouseDownWindow }, touch: null }, own);
    expect(removed).toEqual([["mousedown", onMouseDownWindow]]);
    expect(top.removed).toEqual([["mousedown", onMouseDownWindow]]);
  });

  it("copes with a cross-origin parent and with input that has no mouse or touch manager", () => {
    const own = fakeWindow().own;
    Object.defineProperty(own, "top", {
      get: () => {
        throw new Error("cross-origin");
      },
    });
    expect(() => dropOffCanvasPresses({ mouse: null, touch: { onTouchStartWindow } }, own)).not.toThrow();
  });
});
