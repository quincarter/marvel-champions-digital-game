// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { focusStopsOf } from "../../../../dom/element-stops.js";
import { DEFAULT_FIT } from "../../own-picture.js";
import type { McOwnPicture } from "../McOwnPicture.js";
import "../mc-own-picture.js";

afterEach(() => document.body.replaceChildren());

async function mount() {
  const el = document.createElement("mc-own-picture") as McOwnPicture;
  el.picture = { url: "blob:x", version: 1, width: 1000, height: 1000, fit: DEFAULT_FIT };
  document.body.append(el);
  await el.updateComplete;
  const fits = vi.fn();
  el.addEventListener("mc-own-fit", (event) => fits(event.detail.fit.focus));
  return { el, fits };
}

const preview = (el: McOwnPicture) => el.shadowRoot!.querySelector<HTMLElement>(".preview")!;
const pointer = (type: string, x: number, y: number) =>
  new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true });

describe("mc-own-picture", () => {
  it("moves with the arrows only after Enter, so the preview never traps the focus", async () => {
    const { el, fits } = await mount();
    const stop = () => focusStopsOf(el, () => ({ x: 0, y: 0, width: 1, height: 1 })).get("place")!;
    expect(stop().steer!("right")).toBe(false);
    stop().activate();
    await el.updateComplete;
    expect(stop().steer!("right")).toBe(true);
    // The picture goes right, so what is in view lies further left on it.
    expect(fits).toHaveBeenLastCalledWith({ x: DEFAULT_FIT.focus.x - 0.05, y: DEFAULT_FIT.focus.y });
    stop().activate();
    await el.updateComplete;
    expect(stop().steer!("down")).toBe(false);
    expect(fits).toHaveBeenCalledTimes(1);
  });

  it("saves a drag once, on release, and nothing for a press that did not move", async () => {
    const { el, fits } = await mount();
    preview(el).getBoundingClientRect = () => new DOMRect(0, 0, 400, 160);
    preview(el).dispatchEvent(pointer("pointerdown", 100, 50));
    preview(el).dispatchEvent(pointer("pointerup", 101, 50));
    expect(fits).not.toHaveBeenCalled();
    preview(el).dispatchEvent(pointer("pointerdown", 100, 50));
    preview(el).dispatchEvent(pointer("pointermove", 140, 50));
    preview(el).dispatchEvent(pointer("pointermove", 160, 50));
    expect(fits).not.toHaveBeenCalled();
    preview(el).dispatchEvent(pointer("pointerup", 160, 50));
    expect(fits).toHaveBeenCalledTimes(1);
    expect(fits.mock.calls[0]![0].x).toBeLessThan(DEFAULT_FIT.focus.x);
  });

  it("gives the arrows back to one Escape, and leaves the next one to the screen", async () => {
    const { el } = await mount();
    const stop = () => focusStopsOf(el, () => ({ x: 0, y: 0, width: 1, height: 1 })).get("place")!;
    stop().activate();
    await el.updateComplete;
    expect(stop().release!()).toBe(true);
    expect(stop().release!()).toBe(false);
  });

  it("leaves a finger's drag to the page until a tap gives the picture the finger", async () => {
    const { el, fits } = await mount();
    preview(el).getBoundingClientRect = () => new DOMRect(0, 0, 400, 160);
    const finger = (type: string, x: number) =>
      new PointerEvent(type, { pointerId: 2, pointerType: "touch", clientX: x, clientY: 50, button: 0 });
    const drag = () => {
      for (const event of [finger("pointerdown", 100), finger("pointermove", 160), finger("pointerup", 160)])
        preview(el).dispatchEvent(event);
    };
    drag();
    expect(fits).not.toHaveBeenCalled();
    preview(el).dispatchEvent(finger("pointerdown", 100));
    preview(el).dispatchEvent(finger("pointerup", 100));
    preview(el).dispatchEvent(new MouseEvent("click", { detail: 1 }));
    await el.updateComplete;
    drag();
    expect(fits).toHaveBeenCalledTimes(1);
  });

  it("says how to open the file window when the press could not", async () => {
    const { el } = await mount();
    vi.stubGlobal("navigator", { userActivation: { isActive: false } });
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="choose"]')!.dispatchEvent(new CustomEvent("mc-press"));
    await el.updateComplete;
    vi.unstubAllGlobals();
    expect(el.shadowRoot!.querySelector(".failure")!.textContent).toContain("Press Enter");
  });

  it("keeps the newest change showing when an older one lands, and through a drag after it", async () => {
    const { el, fits } = await mount();
    const zoomUp = () => el.shadowRoot!.querySelector('[data-slider="zoom"]')!;
    const step = async () => {
      zoomUp().dispatchEvent(new CustomEvent("mc-step", { detail: { key: "volume", direction: 1 } }));
      await el.updateComplete;
    };
    const land = async (zoom: number) => {
      el.picture = { url: "blob:x", version: 1, width: 1000, height: 1000, fit: { ...DEFAULT_FIT, zoom } };
      await el.updateComplete;
    };
    const shown = () => zoomUp().getAttribute("label");
    await step();
    await step();
    await land(1.25);
    expect(shown()).toBe("1.5×");
    preview(el).getBoundingClientRect = () => new DOMRect(0, 0, 400, 160);
    preview(el).dispatchEvent(pointer("pointerdown", 100, 50));
    preview(el).dispatchEvent(pointer("pointermove", 160, 50));
    await land(1.5);
    preview(el).dispatchEvent(pointer("pointerup", 160, 50));
    expect(fits).toHaveBeenCalledTimes(3);
    expect(fits.mock.calls[2]![0].x).toBeLessThan(DEFAULT_FIT.focus.x);
  });

  it("drops what a broken-off slider drag showed", async () => {
    const { el } = await mount();
    const slider = el.shadowRoot!.querySelector('[data-slider="zoom"]')!;
    slider.dispatchEvent(new CustomEvent("mc-slide", { detail: { key: "volume", share: 1, commit: false } }));
    await el.updateComplete;
    expect(slider.getAttribute("label")).toBe("4×");
    slider.dispatchEvent(new CustomEvent("mc-slide-cancel"));
    await el.updateComplete;
    expect(slider.getAttribute("label")).toBe("1×");
  });

  it("ends move mode on a press anywhere else, with no blur to say so", async () => {
    const { el } = await mount();
    const stop = () => focusStopsOf(el, () => ({ x: 0, y: 0, width: 1, height: 1 })).get("place")!;
    stop().activate();
    await el.updateComplete;
    preview(el).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    expect(stop().steer!("left")).toBe(true);
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(stop().steer!("left")).toBe(false);
  });

  it("goes back to the last change asked for when a drag is broken off, and to the kept fit when a save fails", async () => {
    const { el } = await mount();
    const slider = el.shadowRoot!.querySelector('[data-slider="zoom"]')!;
    const shown = () => slider.getAttribute("label");
    slider.dispatchEvent(new CustomEvent("mc-step", { detail: { key: "volume", direction: 1 } }));
    await el.updateComplete;
    preview(el).getBoundingClientRect = () => new DOMRect(0, 0, 400, 160);
    preview(el).dispatchEvent(pointer("pointerdown", 100, 50));
    preview(el).dispatchEvent(pointer("pointermove", 160, 50));
    preview(el).dispatchEvent(pointer("pointercancel", 160, 50));
    await el.updateComplete;
    expect(shown()).toBe("1.25×");
    el.failure = "No room left on this device.";
    await el.updateComplete;
    expect(shown()).toBe("1×");
  });
});
