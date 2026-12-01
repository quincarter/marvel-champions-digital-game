// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { HoverService, hoverServiceOf, type PinTarget } from "./hover-service.js";

vi.mock("../../art/art-source.js", () => ({
  artFor: () => ({ key: "k", url: "/card-art/01001a.png" }),
  defaultFaceFor: () => ({ kind: "front" }),
}));

afterEach(() => document.body.replaceChildren());

function serviceOf(): { service: HoverService; off: () => void } {
  const service = new HoverService({
    cardOf: () => ({ name: "Rhino" }) as never,
    scale: () => "2x" as never,
    viewport: () => ({ width: 1280, height: 800 }),
  });
  const shell = document.createElement("div");
  document.body.append(shell);
  return { service, off: service.attach(shell, window) };
}

const popover = (): HTMLElement => document.querySelector<HTMLElement>(".mc-hover-popover")!;

describe("a held Inspect's zoom on a routed page", () => {
  it("shows the pinned card at once beside its picture, follows the focus, and stays through a key press", () => {
    const { service, off } = serviceOf();
    let target: PinTarget | null = { cardId: "01001a", rect: { x: 100, y: 100, width: 80, height: 112 } };
    service.pin(() => target);
    expect(service.shownFor).toBe("01001a");
    expect(popover().style.display).toBe("block");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    expect(service.shownFor).toBe("01001a");
    target = { cardId: "01002a", rect: { x: 300, y: 100, width: 80, height: 112 } };
    service.refreshPin();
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
});
