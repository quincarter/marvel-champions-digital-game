// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({
  deps: null as null | { cardIds: () => Map<string, unknown>; area: (p: unknown) => unknown },
}));

vi.mock("./card-hover-preview.js", () => ({
  HoverPreview: class {
    shownRect = null;
    constructor(_scene: unknown, deps: NonNullable<typeof seen.deps>) {
      seen.deps = deps;
    }
    suppress = vi.fn();
    destroy = vi.fn();
  },
  screenHoverArea: vi.fn(() => ({ x: 0, y: 0, width: 1, height: 1, shared: true })),
}));

import { SCENES } from "../scenes/keys.js";
import { bindRegionCards } from "./region-card-interaction.js";

function region() {
  const element = document.createElement("div");
  document.body.append(element);
  return {
    element,
    rectOf: () => ({ x: 1, y: 2, width: 3, height: 4 }),
    forwardMouseMoves: vi.fn(() => () => undefined),
    setHoles: vi.fn(() => () => undefined),
  };
}

const scene = (launch = vi.fn()) => ({ scene: { launch } }) as never;

const hover = (el: HTMLElement, cardId: string, face?: unknown) => {
  const picture = document.createElement("span");
  el.append(picture);
  picture.dispatchEvent(new CustomEvent("mc-card-hover", { detail: { cardId, face }, bubbles: true, composed: true }));
};

describe("bindRegionCards options", () => {
  it("launches Inspect with the fallback face by default", () => {
    const launch = vi.fn();
    const r = region();
    bindRegionCards(scene(launch), r as never, { fallbackFace: { kind: "hero" } });
    r.element.dispatchEvent(new CustomEvent("mc-card-inspect", { detail: { cardId: "c1" } }));
    expect(launch).toHaveBeenCalledWith(SCENES.inspect, { card: { cardId: "c1", face: { kind: "hero" } } });
  });

  it("lets a scene own Inspect, the record lookup and the popover's extra card data", () => {
    const launch = vi.fn();
    const r = region();
    const inspect = vi.fn();
    const ui = bindRegionCards(scene(launch), r as never, {
      inspect,
      recordOf: (id) => ({ id, name: "Record" }) as never,
      enrich: (rect) => ({ ...rect, extra: true }) as never,
    });
    r.element.dispatchEvent(new CustomEvent("mc-card-inspect", { detail: { cardId: "c2", face: "f" } }));
    expect(inspect).toHaveBeenCalledWith("c2", "f");
    expect(launch).not.toHaveBeenCalled();
    hover(r.element, "c2");
    const [rect] = [...ui.cards.hovered().values()];
    expect(rect).toMatchObject({ extra: true, card: { id: "c2" } });
    ui.destroy();
  });

  it("reads the hovered pictures through the scene's own card source, and its own area rule", () => {
    const r = region();
    const area = vi.fn(() => null);
    bindRegionCards(scene(), r as never, {
      area,
      cardIds: (hovered) => new Map([...hovered].map(([slot, rect]) => [slot, { ...rect, art: "promo" } as never])),
    });
    hover(r.element, "c3");
    const shown = [...seen.deps!.cardIds().values()];
    expect(shown[0]).toMatchObject({ art: "promo" });
    expect(seen.deps!.area({})).toBeNull();
    expect(area).toHaveBeenCalled();
  });

  it("uses the shared area rule when the scene gives none, and tears everything down in one call", () => {
    const r = region();
    const ui = bindRegionCards(scene(), r as never, { fallbackFace: { kind: "front" } });
    expect(seen.deps!.area({})).toMatchObject({ shared: true });
    ui.destroy();
    expect((ui.hover as unknown as { destroy: ReturnType<typeof vi.fn> }).destroy).toHaveBeenCalledTimes(1);
  });
});
