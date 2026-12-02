// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoverService } from "./hover-service.js";

const art = vi.hoisted(() => ({ url: "/card-art/01001a.png" as string | null }));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => (art.url ? { key: "k", url: art.url } : null),
  defaultFaceFor: () => ({ kind: "front" }),
}));

vi.mock("../../view/generated-face-model.js", () => ({
  PIP_GLYPH: { physical: "P", mental: "M", energy: "E", wild: "*" },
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
  it("shows the card's scan beside the picture after the delay, and not before", () => {
    hover(root, small);
    vi.advanceTimersByTime(299);
    expect(popover().style.display).toBe("none");
    vi.advanceTimersByTime(1);
    expect(popover().style.display).toBe("block");
    expect(popover().querySelector("img")?.getAttribute("src")).toBe("/card-art/01001a.png");
    expect(service.shownFor).toBe("01001a");
  });

  it("is bigger than the picture it hovers and stays inside the window", () => {
    hover(root, { left: 1900, top: 1060, width: 80, height: 112 });
    vi.advanceTimersByTime(300);
    const left = parseFloat(popover().style.left);
    const top = parseFloat(popover().style.top);
    const width = parseFloat(popover().style.width);
    const height = parseFloat(popover().style.height);
    expect(height).toBeGreaterThan(112);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(1920);
    expect(top + height).toBeLessThanOrEqual(1080);
  });

  it("follows the mouse", () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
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

  it("is desktop only: nothing on a phone or tablet window", () => {
    view = { width: 412, height: 924 };
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(popover().style.display).toBe("none");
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

  it("closes on a press, a wheel turn or a key", () => {
    for (const make of [
      () => new PointerEvent("pointerdown", { pointerType: "mouse" }),
      () => new WheelEvent("wheel"),
      () => new KeyboardEvent("keydown", { key: "a" }),
    ]) {
      hover(root, small);
      vi.advanceTimersByTime(300);
      expect(popover().style.display).toBe("block");
      window.dispatchEvent(make());
      expect(popover().style.display).toBe("none");
    }
  });

  it("stays up through a modifier key alone (Shift shows the key hints, #1110), and counts one showing", () => {
    hover(root, small);
    vi.advanceTimersByTime(300);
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

  it("removes its listeners and its element when destroyed", () => {
    service.destroy();
    expect(document.querySelector(".mc-hover-popover")).toBeNull();
    hover(root, small);
    vi.advanceTimersByTime(1000);
    expect(document.querySelector(".mc-hover-popover")).toBeNull();
  });
});
