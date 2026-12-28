// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoverService } from "./hover-service.js";
import { HOVER_SCAN_WAIT_MS } from "../../view/card-hover.js";

const art = vi.hoisted(() => ({ url: "/card-art/01001a.png" as string | null }));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => (art.url ? { key: "k", url: art.url } : null),
  defaultFaceFor: () => ({ kind: "front" }),
}));

vi.mock("../../view/generated-face-model.js", () => ({
  faceScaleOf: (width: number) => Math.max(0.62, Math.min(1.8, width / 150)),
  statLineOf: (stats: { label: string; value: string }[]) =>
    stats.map((stat) => stat.label + " " + stat.value).join(" / "),
  faceModelOf: (card: { name: string }) => ({
    name: card.name,
    typeLine: "Ally",
    cost: 2,
    traits: ["Avenger"],
    rulesText: "Does a thing.",
    resourceIcons: ["physical"],
    stats: [{ label: "ATK", value: "3" }],
  }),
}));

const record = { name: "Black Widow" } as never;

const shell = (): HTMLElement => {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
};

const hover = (target: HTMLElement, rect: { left: number; top: number; width: number; height: number }): void => {
  target.dispatchEvent(
    new CustomEvent("mc-card-hover", {
      bubbles: true,
      composed: true,
      detail: {
        cardId: "01001a",
        rect: { ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height },
      },
    }),
  );
};
const end = (target: HTMLElement): void => {
  target.dispatchEvent(
    new CustomEvent("mc-card-hover-end", { bubbles: true, composed: true, detail: { cardId: "01001a" } }),
  );
};

const popover = (): HTMLElement => document.querySelector<HTMLElement>(".mc-hover-popover")!;
/** The popover's scan finishes loading (and decoding). */
const loaded = async (): Promise<void> => {
  popover().querySelector("img")!.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(0);
};
const small = { left: 100, top: 100, width: 80, height: 112 };

let scale: "off" | "2x" = "2x";
let view = { width: 1920, height: 1080 };
let service: HoverService;
let root: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  art.url = "/card-art/01001a.png";
  scale = "2x";
  view = { width: 1920, height: 1080 };
  root = shell();
  service = new HoverService({ cardOf: () => undefined, scale: () => scale, viewport: () => view });
  service.attach(root);
});
afterEach(() => {
  service.destroy();
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe("HoverService", () => {
  it("shows the card's scan beside the picture after the delay, and not before", async () => {
    hover(root, small);
    vi.advanceTimersByTime(299);
    expect(popover().style.display).toBe("none");
    vi.advanceTimersByTime(1);
    // Not until the scan is in (#1138): no empty box for it to pop into.
    expect(popover().style.display).toBe("none");
    await loaded();
    expect(popover().style.display).toBe("block");
    expect(popover().querySelector("img")?.getAttribute("src")).toBe("/card-art/01001a.png");
    expect(service.shownFor).toBe("01001a");
  });

  it("is bigger than the picture it hovers and stays inside the window", async () => {
    hover(root, { left: 1900, top: 1060, width: 80, height: 112 });
    vi.advanceTimersByTime(300);
    await loaded();
    const left = parseFloat(popover().style.left);
    const top = parseFloat(popover().style.top);
    const width = parseFloat(popover().style.width);
    const height = parseFloat(popover().style.height);
    expect(height).toBeGreaterThan(112);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(1920);
    expect(top + height).toBeLessThanOrEqual(1080);
  });

  it("follows the mouse", async () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
    await loaded();
    const before = parseFloat(popover().style.top);
    window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: 600, clientY: 700 }));
    expect(parseFloat(popover().style.top)).not.toBe(before);
  });

  it("leaves with the mouse, and never opens if the mouse left inside the delay", () => {
    hover(root, small);
    vi.advanceTimersByTime(100);
    end(root);
    vi.advanceTimersByTime(1000);
    expect(popover().style.display).toBe("none");
    hover(root, small);
    vi.advanceTimersByTime(300);
    end(root);
    expect(popover().style.display).toBe("none");
    expect(service.shownFor).toBeNull();
  });

  it("shows in a window smaller than a desktop's too, inside it and off the picture", async () => {
    for (const [width, height] of [
      [412, 924],
      [820, 1180],
      [960, 540],
    ] as const) {
      view = { width, height };
      hover(root, small);
      vi.advanceTimersByTime(300);
      await loaded();
      const box = popover();
      expect(box.style.display).toBe("block");
      const [left, top, w, h] = [box.style.left, box.style.top, box.style.width, box.style.height].map(parseFloat);
      expect(left! >= 0 && top! >= 0 && left! + w! <= width && top! + h! <= height).toBe(true);
      const { left: x, top: y } = small;
      expect(left! >= x + small.width || left! + w! <= x || top! >= y + small.height || top! + h! <= y).toBe(true);
      end(root);
    }
  });

  it("is off when the setting is off", () => {
    scale = "off";
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(popover().style.display).toBe("none");
  });

  it("skips a card already drawn large enough to read", () => {
    hover(root, { left: 100, top: 100, width: 200, height: 280 });
    vi.advanceTimersByTime(1000);
    expect(popover().style.display).toBe("none");
  });

  it("shows nothing for a card with no scan and no record", () => {
    art.url = null;
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(popover().style.display).toBe("none");
  });

  it("shows the generated face from the card's record when it has no scan", () => {
    art.url = null;
    service.destroy();
    service = new HoverService({ cardOf: () => record, scale: () => scale, viewport: () => view });
    service.attach(root);
    hover(root, small);
    vi.advanceTimersByTime(300);
    expect(popover().style.display).toBe("block");
    const face = popover().querySelector(".mc-generated-face")!;
    expect(face.textContent).toContain("Black Widow");
    expect(face.textContent).toContain("ATK 3");
    expect(face.textContent).toContain("Does a thing.");
    expect(popover().querySelector("img")?.style.display).toBe("none");
  });

  it("swaps to the generated face when the scan does not load, and clears it with the hover", () => {
    service.destroy();
    service = new HoverService({ cardOf: () => record, scale: () => scale, viewport: () => view });
    service.attach(root);
    hover(root, small);
    vi.advanceTimersByTime(300);
    expect(popover().querySelector(".mc-generated-face")).toBeNull();
    popover().querySelector("img")!.dispatchEvent(new Event("error"));
    expect(popover().querySelector(".mc-generated-face")).not.toBeNull();
    end(root);
    expect(popover().querySelector(".mc-generated-face")).toBeNull();
  });

  it("asks for the scan once the mouse rests on the card, and opens straight on it when it is in by the delay's end (#1138)", async () => {
    hover(root, small);
    vi.advanceTimersByTime(99);
    expect(popover().querySelector("img")?.getAttribute("src")).toBeNull();
    vi.advanceTimersByTime(1);
    expect(popover().querySelector("img")?.getAttribute("src")).toBe("/card-art/01001a.png");
    await loaded();
    expect(popover().style.display).toBe("none");
    await vi.advanceTimersByTimeAsync(200);
    expect(popover().style.display).toBe("block");
  });

  it("a sweep across the card asks for nothing (#1138)", () => {
    hover(root, small);
    vi.advanceTimersByTime(50);
    end(root);
    vi.advanceTimersByTime(1000);
    expect(popover().querySelector("img")?.getAttribute("src")).toBeNull();
  });

  it("a slow scan: the generated face stands in once the wait runs out, and the scan replaces it when it lands (#1138)", async () => {
    service.destroy();
    service = new HoverService({ cardOf: () => record, scale: () => scale, viewport: () => view });
    service.attach(root);
    hover(root, small);
    vi.advanceTimersByTime(300);
    expect(popover().style.display).toBe("none");
    vi.advanceTimersByTime(HOVER_SCAN_WAIT_MS);
    expect(popover().style.display).toBe("block");
    expect(popover().querySelector(".mc-generated-face")).not.toBeNull();
    await loaded();
    expect(popover().querySelector(".mc-generated-face")).toBeNull();
    expect(popover().querySelector("img")?.style.display).toBe("block");
  });

  it("closes on a press, a wheel turn or a key", async () => {
    for (const make of [
      () => new PointerEvent("pointerdown", { pointerType: "mouse" }),
      () => new WheelEvent("wheel"),
      () => new KeyboardEvent("keydown", { key: "a" }),
    ]) {
      hover(root, small);
      vi.advanceTimersByTime(300);
      await loaded();
      expect(popover().style.display).toBe("block");
      window.dispatchEvent(make());
      expect(popover().style.display).toBe("none");
    }
  });

  it("stays up through a modifier key alone (Shift shows the key hints, #1110), and counts one showing", async () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
    await loaded();
    const build = service.debugPopover?.build;
    for (const key of ["Shift", "Control", "Alt", "Meta"]) window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    expect(popover().style.display).toBe("block");
    expect(service.debugPopover).toEqual({ dom: true, key: "01001a", build });
  });

  it("opens nothing while something above the page does not allow it", () => {
    service.destroy();
    service = new HoverService({
      cardOf: () => undefined,
      scale: () => scale,
      viewport: () => view,
      allowed: () => false,
    });
    service.attach(root);
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(service.shownFor).toBeNull();
  });

  it("opens nothing when something above the page opened while its scan loaded (#1138)", async () => {
    let open = true;
    service.destroy();
    service = new HoverService({
      cardOf: () => undefined,
      scale: () => scale,
      viewport: () => view,
      allowed: () => open,
    });
    service.attach(root);
    hover(root, small);
    vi.advanceTimersByTime(300);
    open = false;
    await loaded();
    expect(service.shownFor).toBeNull();
    expect(popover().style.display).toBe("none");
  });

  it("a scan that loads but does not decode counts as failed: the generated face, never a broken picture (#1138)", async () => {
    service.destroy();
    service = new HoverService({ cardOf: () => record, scale: () => scale, viewport: () => view });
    service.attach(root);
    const decode = vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(new Error("EncodingError"));
    hover(root, small);
    vi.advanceTimersByTime(300);
    await loaded();
    expect(popover().style.display).toBe("block");
    expect(popover().querySelector(".mc-generated-face")).not.toBeNull();
    expect(popover().querySelector("img")?.style.display).toBe("none");
    decode.mockRestore();
  });

  it("opens nothing when the hover was turned off while its scan loaded (#1138)", async () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
    scale = "off";
    await loaded();
    expect(service.shownFor).toBeNull();
    expect(popover().style.display).toBe("none");
  });

  it("sizes the popover for the window as it is when the scan lands, not when the hover began (#1138)", async () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
    view = { width: 1280, height: 720 };
    await loaded();
    const box = popover();
    expect(parseFloat(box.style.left) + parseFloat(box.style.width)).toBeLessThanOrEqual(1280);
    expect(parseFloat(box.style.top) + parseFloat(box.style.height)).toBeLessThanOrEqual(720);
  });

  it("removes its listeners and its element when destroyed", () => {
    service.destroy();
    expect(document.querySelector(".mc-hover-popover")).toBeNull();
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(document.querySelector(".mc-hover-popover")).toBeNull();
  });
});

describe("HoverService over a page couch mode scales up", () => {
  /** The popover open for a picture drawn at `rect` on screen, with the page at `pageScale`. */
  const openAt = async (rect: typeof small, pageScale: number) => {
    service.destroy();
    service = new HoverService({
      cardOf: () => undefined,
      scale: () => scale,
      viewport: () => view,
      pageScale: () => pageScale,
    });
    service.attach(root);
    hover(root, rect);
    await vi.advanceTimersByTimeAsync(1000);
    await loaded();
    const { display, left, top, width, height, transform } = popover().style;
    return {
      display,
      transform,
      left: parseFloat(left),
      top: parseFloat(top),
      w: parseFloat(width),
      h: parseFloat(height),
    };
  };
  const times = (rect: typeof small, by: number) => ({
    left: rect.left * by,
    top: rect.top * by,
    width: rect.width * by,
    height: rect.height * by,
  });

  it("opens for a card whose picture only the scale makes large", async () => {
    // 180px tall on the page, 270px on screen: over the limit for a card already large enough to read.
    const tall = { left: 100, top: 100, width: 129, height: 180 };
    expect((await openAt(times(tall, 1.5), 1.5)).display).toBe("block");
    expect((await openAt(times(tall, 1.5), 1)).display).toBe("none");
  });

  it("is as much larger as the page, and stays on screen", async () => {
    const plain = await openAt(small, 1);
    const scaled = await openAt(times(small, 2), 2);
    expect(plain.transform).toBe("");
    expect(scaled.transform).toBe("scale(2)");
    expect([scaled.w, scaled.h]).toEqual([plain.w, plain.h]);
    expect(scaled.left).toBeGreaterThanOrEqual(0);
    expect(scaled.top).toBeGreaterThanOrEqual(0);
    expect(scaled.left + scaled.w * 2).toBeLessThanOrEqual(view.width);
    expect(scaled.top + scaled.h * 2).toBeLessThanOrEqual(view.height);
  });
});
