// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { HoverService, setHoverSource } from "./hover-service.js";

vi.mock("../../art/art-source.js", () => ({
  // No pool picture for any card: only a page's own picture shows.
  artFor: () => null,
  defaultFaceFor: () => ({ kind: "front" }),
}));
vi.mock("./generated-face.js", () => ({ renderGeneratedFace: () => document.createElement("div") }));

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** A shell with a page in it and a picture in the page; the pool knows no card. */
function setup() {
  vi.useFakeTimers();
  const service = new HoverService({
    cardOf: () => undefined,
    scale: () => "2x" as never,
    viewport: () => ({ width: 1280, height: 800 }),
    delayMs: 10,
  });
  const shell = document.createElement("div");
  const page = document.createElement("div");
  const picture = document.createElement("img");
  page.append(picture);
  shell.append(page);
  document.body.append(shell);
  const off = service.attach(shell, window);
  const hover = (): void => {
    picture.dispatchEvent(
      new CustomEvent("mc-card-hover", {
        bubbles: true,
        composed: true,
        detail: { cardId: "pack-1", rect: { left: 10, top: 10, width: 60, height: 84 } },
      }),
    );
    vi.advanceTimersByTime(20);
  };
  return { service, page, picture, hover, off };
}

const image = (): HTMLImageElement => document.querySelector<HTMLImageElement>(".mc-hover-popover img")!;

describe("a page's own hover source", () => {
  it("shows a card no pool has from the page's record and picture", async () => {
    const s = setup();
    s.hover();
    expect(s.service.shownFor).toBeNull();
    const undo = setHoverSource(s.page, () => ({ art: { key: "p", url: "/preview/pack-1.png" } }));
    s.hover();
    image().dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(s.service.shownFor).toBe("pack-1");
    expect(image().getAttribute("src")).toBe("/preview/pack-1.png");
    undo();
    s.hover();
    expect(s.service.shownFor).toBeNull();
    s.off();
    s.service.destroy();
  });

  it("a page that gave its source back no longer answers, though a newer source for it stays", () => {
    const s = setup();
    const first = setHoverSource(s.page, () => ({ card: { name: "Old" } as never }));
    setHoverSource(s.page, () => ({ art: { key: "n", url: "/new.png" } }));
    first();
    s.hover();
    expect(image().getAttribute("src")).toBe("/new.png");
    s.off();
    s.service.destroy();
  });

  it("a picture with no record whose scan fails shows nothing, and is not reported as showing (#1138)", async () => {
    const s = setup();
    setHoverSource(s.page, () => ({ art: { key: "p", url: "/p.png" } }));
    s.hover();
    image().dispatchEvent(new Event("error"));
    await vi.advanceTimersByTimeAsync(3000);
    expect(s.service.shownFor).toBeNull();
    expect(s.service.debugPopover).toBeNull();
    expect(document.querySelector<HTMLElement>(".mc-hover-popover")!.style.display).toBe("none");
    s.off();
    s.service.destroy();
  });

  it("opens no popover when the page leaves while its scan loads (#1138)", async () => {
    const s = setup();
    setHoverSource(s.page, () => ({ art: { key: "p", url: "/p.png" } }));
    s.hover();
    s.page.remove();
    image().dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(s.service.shownFor).toBeNull();
    expect(document.querySelector<HTMLElement>(".mc-hover-popover")!.style.display).toBe("none");
    s.off();
    s.service.destroy();
  });

  it("opens no popover for a picture whose page left during the delay", () => {
    const s = setup();
    setHoverSource(s.page, () => ({ art: { key: "p", url: "/p.png" } }));
    s.picture.dispatchEvent(
      new CustomEvent("mc-card-hover", {
        bubbles: true,
        composed: true,
        detail: { cardId: "pack-1", rect: { left: 10, top: 10, width: 60, height: 84 } },
      }),
    );
    s.page.remove();
    vi.advanceTimersByTime(20);
    expect(s.service.shownFor).toBeNull();
    s.off();
    s.service.destroy();
  });
});
