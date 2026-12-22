// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "./mc-title-art.js";
import { FIT_SCALE_EVENT } from "../../../dom/fit-box.js";
import type { McTitleArt } from "./McTitleArt.js";

const bake = vi.hoisted(() => ({
  calls: [] as { url: string; slot: { width: number; height: number }; forPage: boolean | undefined }[],
  fail: false,
  /** When set, a decode waits for it: the test settles decodes in the order it chooses. */
  deferred: new Map<string, (canvas: HTMLCanvasElement) => void>(),
  defer: false,
}));
vi.mock("../../../art/picture-bake-client.js", () => ({
  decodedBakedPicture: async (
    url: string,
    slot: { width: number; height: number },
    _gray: boolean,
    _pixelate: unknown,
    forPage?: boolean,
  ) => {
    bake.calls.push({ url, slot, forPage });
    if (bake.fail) throw new Error("no worker");
    const canvas = document.createElement("canvas");
    canvas.dataset.url = url;
    if (bake.defer) return new Promise<HTMLCanvasElement>((resolve) => bake.deferred.set(url, resolve));
    return canvas;
  },
}));

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

async function mount(src: string | null, phone = false): Promise<McTitleArt> {
  const el = document.createElement("mc-title-art");
  Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: 800, configurable: true });
  el.src = src;
  el.phone = phone;
  document.body.append(el);
  await el.updateComplete;
  await flush();
  await el.updateComplete;
  return el;
}

afterEach(() => {
  document.body.replaceChildren();
  bake.calls.length = 0;
  bake.fail = false;
  bake.defer = false;
  bake.deferred.clear();
});

describe("mc-title-art", () => {
  it("draws the ground and the picture the worker decoded, sized to its box", async () => {
    const el = await mount("/art/title/wallpaper-1.jpg");
    // forPage: a bitmaprenderer canvas on the page crashed the Android WebView, so it asks for a plain 2D one.
    expect(bake.calls).toEqual([
      { url: "/art/title/wallpaper-1.jpg", slot: { width: 400, height: 800 }, forPage: true },
    ]);
    expect(el.shadowRoot!.querySelector(".grid")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("canvas")?.dataset.url).toBe("/art/title/wallpaper-1.jpg");
    expect(el.shadowRoot!.querySelector(".scrim")).toBeNull();
  });

  it("decodes for the size it is drawn at when the page is scaled up (couch mode, a fixed resolution)", async () => {
    const drawn = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 1000, 2000));
    const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(400);
    const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(800);
    await mount("/art/title/wallpaper-1.jpg");
    expect(bake.calls.map((c) => c.slot)).toEqual([{ width: 1000, height: 2000 }]);
    // The window fills a bigger screen: the layout size stays, so only the scale's event tells.
    drawn.mockReturnValue(new DOMRect(0, 0, 1600, 3200));
    window.dispatchEvent(new Event(FIT_SCALE_EVENT));
    await flush();
    expect(bake.calls.at(-1)!.slot).toEqual({ width: 1600, height: 3200 });
    for (const spy of [drawn, width, height]) spy.mockRestore();
  });

  it("puts the scrim over the picture on a phone", async () => {
    const el = await mount("/art/title/wallpaper-1.jpg", true);
    expect(el.shadowRoot!.querySelector(".scrim")).not.toBeNull();
  });

  it("draws the ground alone with no picture, and says it is ready", async () => {
    const el = document.createElement("mc-title-art");
    const ready = vi.fn();
    el.addEventListener("mc-title-art-ready", ready);
    el.src = null;
    document.body.append(el);
    await el.updateComplete;
    await flush();
    expect(el.shadowRoot!.querySelector("canvas")).toBeNull();
    expect(ready).toHaveBeenCalled();
  });

  it("keeps the ground when the worker fails, and still says it is ready", async () => {
    bake.fail = true;
    const el = document.createElement("mc-title-art");
    const ready = vi.fn();
    el.addEventListener("mc-title-art-ready", ready);
    el.src = "/x.jpg";
    document.body.append(el);
    await el.updateComplete;
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("canvas")).toBeNull();
    expect(el.shadowRoot!.querySelector(".grid")).not.toBeNull();
    expect(ready).toHaveBeenCalled();
  });

  it("drops a picture that arrives after the source changed: /a resolves after /b and is not shown", async () => {
    bake.defer = true;
    const el = document.createElement("mc-title-art");
    Object.defineProperty(el, "clientWidth", { value: 400, configurable: true });
    Object.defineProperty(el, "clientHeight", { value: 800, configurable: true });
    el.src = "/a.jpg";
    document.body.append(el);
    await el.updateComplete;
    await flush();
    el.src = "/b.jpg";
    await el.updateComplete;
    await flush();
    const canvasOf = (url: string): HTMLCanvasElement => {
      const canvas = document.createElement("canvas");
      canvas.dataset.url = url;
      return canvas;
    };
    // The newer picture lands first, then the older one arrives late.
    bake.deferred.get("/b.jpg")!(canvasOf("/b.jpg"));
    await flush();
    await el.updateComplete;
    bake.deferred.get("/a.jpg")!(canvasOf("/a.jpg"));
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("canvas")?.dataset.url).toBe("/b.jpg");
  });
});
