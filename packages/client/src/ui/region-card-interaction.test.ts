import { describe, expect, it, vi } from "vitest";

const hoverDestroy = vi.fn();
const cardsDestroy = vi.fn();
vi.mock("../dom/card-events.js", () => ({
  CardEvents: class {
    onInspect: unknown = null;
    hovered = () => [];
    destroy = cardsDestroy;
  },
}));
vi.mock("./card-hover-preview.js", () => ({
  HoverPreview: class {
    shownRect = null;
    suppress = vi.fn();
    destroy = hoverDestroy;
  },
  screenHoverArea: vi.fn(),
}));
vi.mock("../scenes/keys.js", () => ({ SCENES: { inspect: "inspect" } }));

const { bindRegionCards } = await import("./region-card-interaction.js");

/** A region that records what is registered on it and hands back undo handles, as `DomRegion` does. */
function fakeRegion() {
  const state = { forwarding: false, holes: null as unknown };
  return {
    state,
    forwardMouseMoves: vi.fn(() => {
      state.forwarding = true;
      return () => {
        state.forwarding = false;
      };
    }),
    setHoles: vi.fn((holes: unknown) => {
      state.holes = holes;
      return () => {
        if (state.holes === holes) state.holes = null;
      };
    }),
  };
}

describe("bindRegionCards", () => {
  it("leaves nothing installed on the region once its one disposable is called, and says so twice safely", () => {
    const region = fakeRegion();
    const cardUi = bindRegionCards({} as never, region as never, { fallbackFace: { kind: "hero" } });
    expect(region.state.forwarding).toBe(true);
    expect(region.state.holes).not.toBeNull();
    cardUi.destroy();
    expect(region.state.forwarding).toBe(false);
    expect(region.state.holes).toBeNull();
    expect(hoverDestroy).toHaveBeenCalledTimes(1);
    expect(cardsDestroy).toHaveBeenCalledTimes(1);
    cardUi.destroy();
    expect(hoverDestroy).toHaveBeenCalledTimes(1);
    expect(cardsDestroy).toHaveBeenCalledTimes(1);
  });

  it("does not clear holes a later registration installed", () => {
    const region = fakeRegion();
    const cardUi = bindRegionCards({} as never, region as never, { fallbackFace: { kind: "hero" } });
    const later = () => [];
    region.setHoles(later);
    cardUi.destroy();
    expect(region.state.holes).toBe(later);
  });

  it("sets Inspect from the option: the scene's own function, none for null, the Inspect scene by default", () => {
    const own = vi.fn();
    const withOwn = bindRegionCards({} as never, fakeRegion() as never, { inspect: own });
    expect((withOwn.cards as unknown as { onInspect: unknown }).onInspect).toBe(own);
    const none = bindRegionCards({} as never, fakeRegion() as never, { inspect: null });
    expect((none.cards as unknown as { onInspect: unknown }).onInspect).toBeNull();
    const launch = vi.fn();
    const dflt = bindRegionCards({ scene: { launch } } as never, fakeRegion() as never, {
      fallbackFace: { kind: "hero" },
    });
    (dflt.cards as unknown as { onInspect: (id: string, face: unknown) => void }).onInspect("c1", undefined);
    expect(launch).toHaveBeenCalledWith("inspect", { card: { cardId: "c1", face: { kind: "hero" } } });
  });
});
