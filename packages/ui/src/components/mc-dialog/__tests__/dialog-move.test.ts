// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-dialog.js";
import type { McDialog } from "../McDialog.js";
import { clampPlace, MOVE_STEP, steppedPlace } from "../dialog-move.js";
import type { DialogPlace } from "../mc-dialog.types.js";

afterEach(() => document.body.replaceChildren());

const box = { width: 360, height: 420 };
const bounds = { width: 1440, height: 900 };

describe("a movable dialog's place", () => {
  it("stays wholly inside, and at the host's corner when the box is larger than it", () => {
    expect(clampPlace({ x: 5000, y: -40 }, box, bounds)).toEqual({ x: 1080, y: 0 });
    expect(clampPlace({ x: 10, y: 10 }, box, { width: 300, height: 300 })).toEqual({ x: 0, y: 0 });
  });

  it("steps by arrow, and not past an edge", () => {
    expect(steppedPlace({ x: 0, y: 100 }, "right", box, bounds)).toEqual({ x: MOVE_STEP, y: 100 });
    expect(steppedPlace({ x: 0, y: 100 }, "left", box, bounds)).toBeNull();
  });
});

/** happy-dom lays nothing out: the box and host are given their sizes. */
function sized(element: HTMLElement, values: Record<string, number>): void {
  for (const [key, value] of Object.entries(values)) Object.defineProperty(element, key, { get: () => value });
}

describe("mc-dialog movable", () => {
  async function mount() {
    const el = document.createElement("mc-dialog") as McDialog;
    el.heading = "Chat";
    el.movable = true;
    el.innerHTML = `<button slot="heading-end">Close</button>`;
    document.body.append(el);
    await el.updateComplete;
    sized(el, { offsetWidth: 1440, offsetHeight: 900 });
    const dialogBox = el.shadowRoot!.querySelector<HTMLElement>(".box")!;
    sized(dialogBox, { offsetWidth: 360, offsetHeight: 420, offsetLeft: 24, offsetTop: 472 });
    const moves: DialogPlace[] = [];
    el.addEventListener("mc-dialog-move", (event) => moves.push((event as CustomEvent<DialogPlace>).detail));
    return { el, moves, bar: el.shadowRoot!.querySelector<HTMLElement>(".bar")! };
  }

  const pointer = (type: string, x: number, y: number, id = 1): PointerEvent =>
    new PointerEvent(type, {
      pointerId: id,
      pointerType: "touch",
      clientX: x,
      clientY: y,
      bubbles: true,
      composed: true,
    });

  const drag = (from: Element, bar: Element): void => {
    from.dispatchEvent(pointer("pointerdown", 100, 100));
    bar.dispatchEvent(pointer("pointermove", 150, 60));
    bar.dispatchEvent(pointer("pointerup", 150, 60));
  };

  const placed = (el: McDialog) => ({
    placed: el.shadowRoot!.querySelector(".box")!.classList.contains("placed"),
    x: el.style.getPropertyValue("--dialog-x"),
    y: el.style.getPropertyValue("--dialog-y"),
  });

  it("drags by its title bar, but a button on the bar is its own press", async () => {
    const { el, moves, bar } = await mount();
    expect(placed(el)).toEqual({ placed: false, x: "", y: "" });
    drag(el.querySelector("button")!, bar);
    expect(moves).toEqual([]);
    drag(bar.querySelector(".heading")!, bar);
    expect(moves).toEqual([{ x: 74, y: 432 }]);
    await el.updateComplete;
    expect(placed(el)).toEqual({ placed: true, x: "74px", y: "432px" });
  });

  it("stands where the host puts it", async () => {
    const { el } = await mount();
    el.place = { x: 12, y: 34 };
    await el.updateComplete;
    expect(placed(el)).toEqual({ placed: true, x: "12px", y: "34px" });
  });

  it("follows the first finger only", async () => {
    const { moves, bar } = await mount();
    bar.dispatchEvent(pointer("pointerdown", 100, 100, 1));
    bar.dispatchEvent(pointer("pointerdown", 300, 300, 2));
    bar.dispatchEvent(pointer("pointermove", 400, 300, 2));
    bar.dispatchEvent(pointer("pointerup", 400, 300, 2));
    expect(moves).toEqual([]);
    bar.dispatchEvent(pointer("pointermove", 110, 100, 1));
    expect(moves).toEqual([{ x: 34, y: 472 }]);
  });

  it.each(["pointercancel", "lostpointercapture"])("ends the drag on %s", async (ending) => {
    const { moves, bar } = await mount();
    bar.dispatchEvent(pointer("pointerdown", 100, 100));
    bar.dispatchEvent(pointer(ending, 100, 100));
    bar.dispatchEvent(pointer("pointermove", 150, 60));
    expect(moves).toEqual([]);
  });

  it("forgets a drag when it leaves the page", async () => {
    const { el, moves, bar } = await mount();
    bar.dispatchEvent(pointer("pointerdown", 100, 100));
    el.remove();
    document.body.append(el);
    bar.dispatchEvent(pointer("pointermove", 150, 60));
    expect(moves).toEqual([]);
  });

  type Handle = HTMLButtonElement & { steer(direction: string): boolean; release(): boolean };

  it("takes the arrows from the handle only once pressed by key or pad, and gives them back", async () => {
    const { el, moves } = await mount();
    const handle = el.shadowRoot!.querySelector<Handle>(".move")!;
    // Passing over it: the arrow goes on to move focus, and the box stays.
    expect(handle.steer("up")).toBe(false);
    expect(handle.release()).toBe(false);
    // A mouse click (a press with a pointer behind it) does not take them either.
    handle.dispatchEvent(new MouseEvent("click", { detail: 1, bubbles: true }));
    expect(handle.steer("up")).toBe(false);
    handle.click();
    expect(handle.steer("up")).toBe(true);
    expect(moves).toEqual([{ x: 24, y: 472 - MOVE_STEP }]);
    expect(handle.release()).toBe(true);
    expect(handle.steer("up")).toBe(false);
    handle.click();
    handle.dispatchEvent(new FocusEvent("blur"));
    expect(handle.steer("up")).toBe(false);
  });
});
