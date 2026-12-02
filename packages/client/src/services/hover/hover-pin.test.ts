// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { HoverService, hoverServiceOf, type PinTarget } from "./hover-service.js";

vi.mock("../../art/art-source.js", () => ({
  artFor: () => ({ key: "k", url: "/card-art/01001a.png" }),
  defaultFaceFor: () => ({ kind: "front" }),
}));

afterEach(() => document.body.replaceChildren());

let scale = "2x";
function serviceOf(): { service: HoverService; off: () => void } {
  scale = "2x";
  const service = new HoverService({
    cardOf: () => ({ name: "Rhino" }) as never,
    scale: () => scale as never,
    viewport: () => ({ width: 1280, height: 800 }),
  });
  const shell = document.createElement("div");
  document.body.append(shell);
  return { service, off: service.attach(shell, window) };
}

const popover = (): HTMLElement => document.querySelector<HTMLElement>(".mc-hover-popover")!;

describe("a held Inspect's zoom on a routed page", () => {
  it("shows the pinned card beside its picture once its scan is in, follows the focus, and stays through a key press", async () => {
    const { service, off } = serviceOf();
    let target: PinTarget | null = { cardId: "01001a", rect: { x: 100, y: 100, width: 80, height: 112 } };
    service.pin(() => target);
    // Never an empty box before the scan, and not reported as showing while it waits (#1138).
    expect(service.shownFor).toBeNull();
    expect(popover().style.display).toBe("none");
    popover().querySelector("img")!.dispatchEvent(new Event("load"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(popover().style.display).toBe("block");
    expect(service.shownFor).toBe("01001a");
    // The page rewires around the same card in the same place: the zoom stays up, its scan not reloaded.
    const src = popover().querySelector("img")!.getAttribute("src");
    service.refreshPin();
    expect(popover().style.display).toBe("block");
    expect(popover().querySelector("img")!.getAttribute("src")).toBe(src);
    expect(service.shownFor).toBe("01001a");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    expect(service.shownFor).toBe("01001a");
    // The Card hover size changed under the held zoom: it rebuilds at the new size rather than keeping the old one.
    scale = "3x";
    service.refreshPin();
    expect(popover().style.display).toBe("none");
    popover().querySelector("img")!.dispatchEvent(new Event("load"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.shownFor).toBe("01001a");
    target = { cardId: "01002a", rect: { x: 300, y: 100, width: 80, height: 112 } };
    service.refreshPin();
    popover().querySelector("img")!.dispatchEvent(new Event("load"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.shownFor).toBe("01002a");
    service.unpin();
    expect(service.shownFor).toBeNull();
    expect(popover().style.display).toBe("none");
    off();
    service.destroy();
  });

  it("a focused stop with no picture shows nothing", () => {
    const { service, off } = serviceOf();
    service.pin(() => null);
    expect(service.shownFor).toBeNull();
    off();
    service.destroy();
  });

  it("a page finds the shell's hover service through a request event", () => {
    const { service, off } = serviceOf();
    const outlet = document.createElement("div");
    document.body.append(outlet);
    outlet.addEventListener("mc-hover-service", (event) => {
      (event as unknown as { service: HoverService }).service = service;
    });
    const page = document.createElement("div");
    outlet.append(page);
    expect(hoverServiceOf(page)).toBe(service);
    expect(hoverServiceOf(document.createElement("div"))).toBeNull();
    off();
    service.destroy();
  });

  it("a large picture shows its card only on a page marked data-hover-large", async () => {
    vi.useFakeTimers();
    const service = new HoverService({
      cardOf: () => ({ name: "Rhino" }) as never,
      scale: () => "2x" as never,
      viewport: () => ({ width: 1280, height: 800 }),
      delayMs: 10,
    });
    const shell = document.createElement("div");
    document.body.append(shell);
    const off = service.attach(shell, window);
    const hoverFrom = (page: HTMLElement): void => {
      const picture = document.createElement("div");
      page.append(picture);
      picture.dispatchEvent(
        new CustomEvent("mc-card-hover", {
          bubbles: true,
          composed: true,
          detail: { cardId: "01094", rect: { left: 20, top: 20, width: 300, height: 440, x: 20, y: 20 } },
        }),
      );
      vi.advanceTimersByTime(50);
    };
    const plain = document.createElement("div");
    shell.append(plain);
    hoverFrom(plain);
    expect(service.shownFor).toBeNull();
    const art = document.createElement("div");
    art.setAttribute("data-hover-large", "");
    shell.append(art);
    hoverFrom(art);
    document.querySelector(".mc-hover-popover img")!.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(service.shownFor).toBe("01094");
    off();
    service.destroy();
    vi.useRealTimers();
  });
});
