// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import { GUARDED_EVENTS, guardRegion } from "./dom-region.js";

afterEach(() => document.body.replaceChildren());

const touch = (type: string, clientY: number): PointerEvent =>
  new PointerEvent(type, { pointerId: 7, pointerType: "touch", clientY, bubbles: true, composed: true });

/** A region's box holding a real dialog, and a scene listening on the page inside it. */
async function dialogRegion(takes: { value: boolean }) {
  const wrap = document.createElement("div");
  const page = document.createElement("div");
  wrap.append(page);
  document.body.append(wrap);
  const dialog = document.createElement("mc-dialog");
  dialog.heading = "Leave";
  page.append(dialog);
  await dialog.updateComplete;
  const dismissed: number[] = [];
  page.addEventListener("mc-dialog-dismiss", () => dismissed.push(1));
  guardRegion(
    wrap,
    () => takes.value,
    () => false,
  );
  return { dialog, dismissed };
}

describe("a dialog's dismissal under the region's input policy", () => {
  it("is a guarded event, like every button press", () => {
    expect(GUARDED_EVENTS).toContain("mc-dialog-dismiss");
  });

  it("does not reach the scene when a second modal covers the region during an armed swipe", async () => {
    const takes = { value: true };
    const { dialog, dismissed } = await dialogRegion(takes);
    const grab = dialog.shadowRoot!.querySelector(".grab")!;
    grab.dispatchEvent(touch("pointerdown", 100));
    grab.dispatchEvent(touch("pointermove", 400));
    // A covering overlay takes the input while the finger is still down.
    takes.value = false;
    grab.dispatchEvent(touch("pointerup", 400));
    expect(dismissed).toEqual([]);
  });

  it("does not reach the scene from a scrim tap while the region is not taking input, and does while it is", async () => {
    const takes = { value: false };
    const { dialog, dismissed } = await dialogRegion(takes);
    dialog.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(dismissed).toEqual([]);
    takes.value = true;
    dialog.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(dismissed).toEqual([1]);
  });
});
