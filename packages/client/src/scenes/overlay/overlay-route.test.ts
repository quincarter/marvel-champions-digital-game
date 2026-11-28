import { describe, expect, it, vi } from "vitest";
import { overlayRouteOptions, PAGE_SHARE } from "./overlay-route.js";

const ring = vi.fn() as never;

function host(over: Partial<Parameters<typeof overlayRouteOptions>[1]> = {}) {
  const scroller = { clientHeight: 500, scrollBy: vi.fn() };
  return {
    scroller,
    options: {
      leaving: () => false,
      typing: () => false,
      scroller: () => scroller,
      close: vi.fn(),
      ring,
      ...over,
    },
  };
}

describe("overlayRouteOptions", () => {
  it("closes on cancel and scrolls the element's scroller by the stick and by a page", () => {
    const { scroller, options } = host();
    const route = overlayRouteOptions({}, options);
    route.onCancel?.();
    expect(options.close).toHaveBeenCalledOnce();
    route.onScroll?.(0, 30, 16);
    expect(scroller.scrollBy).toHaveBeenCalledWith({ top: 30 });
    route.onPage?.(-1);
    expect(scroller.scrollBy).toHaveBeenCalledWith({ top: -500 * PAGE_SHARE });
    expect(route.ring).toBe(ring);
  });

  it("lets a pop-up's own options win over the shared ones", () => {
    const { options } = host();
    const onCancel = vi.fn();
    overlayRouteOptions({ onCancel }, options).onCancel?.();
    expect(onCancel).toHaveBeenCalledOnce();
    expect(options.close).not.toHaveBeenCalled();
  });

  it("stands aside while leaving, typing or the pop-up's own block holds", () => {
    expect(overlayRouteOptions({}, host().options).blocked?.()).toBe(false);
    expect(overlayRouteOptions({}, host({ leaving: () => true }).options).blocked?.()).toBe(true);
    expect(overlayRouteOptions({}, host({ typing: () => true }).options).blocked?.()).toBe(true);
    expect(overlayRouteOptions({ blocked: () => true }, host().options).blocked?.()).toBe(true);
  });

  it("scrolls nothing when the element has no scroller", () => {
    const { options } = host({ scroller: () => null });
    const route = overlayRouteOptions({}, options);
    expect(() => route.onScroll?.(0, 10, 16)).not.toThrow();
    expect(() => route.onPage?.(1)).not.toThrow();
  });
});
