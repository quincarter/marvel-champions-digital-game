// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { FOCUS_SERVICE_EVENT, FocusServiceRequest } from "./focus/focus-stops.js";
import { installPageServices } from "./install-services.js";

vi.mock("../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));
vi.mock("../session.js", () => ({
  appSession: () => ({ settings: { cardHoverScale: "2x", ...hoverCards.settings } }),
}));
vi.mock("../content/pool.js", () => ({ CARDS_BY_ID: new Map([["01001a", { name: "Spider-Man" }]]) }));
/** The overlay popover's cards: a pack's card the base pool lacks, and a hero, through the shared lookup. */
const hoverCards = vi.hoisted(() => ({
  settings: { hoverHeroCard: true, hoverVillainCard: true },
  cards: new Map<string, { name: string; type: string }>([
    ["01001a", { name: "Spider-Man", type: "hero_identity" }],
    ["pack-ally", { name: "A pack's ally", type: "ally" }],
  ]),
}));
vi.mock("../content/hover-card.js", async (actual) => ({
  ...(await actual<typeof import("../content/hover-card.js")>()),
  hoverCardOf: (id: string) => hoverCards.cards.get(id),
}));
vi.mock("../art/art-source.js", () => ({
  artFor: () => ({ key: "k", url: "/card-art/01001a.png" }),
  defaultFaceFor: () => ({ kind: "front" }),
}));

function shell(): { app: HTMLElement; outlet: HTMLElement; phaser: HTMLElement } {
  const app = document.createElement("div");
  const phaser = document.createElement("div");
  const outlet = document.createElement("div");
  outlet.id = "mc-outlet";
  app.append(phaser, outlet);
  document.body.append(app);
  return { app, outlet, phaser };
}

afterEach(() => {
  document.body.replaceChildren();
  hoverCards.settings.hoverHeroCard = true;
});

describe("installPageServices", () => {
  it("answers a page's focus request from the outlet, and not one from a Phaser-hosted panel", () => {
    const { app, outlet, phaser } = shell();
    const services = installPageServices(app);
    const fromPage = new FocusServiceRequest();
    outlet.dispatchEvent(fromPage);
    expect(fromPage.service).toBe(services.focus);
    const fromOverlay = new FocusServiceRequest();
    phaser.dispatchEvent(fromOverlay);
    expect(fromOverlay.service).toBeNull();
    services.dispose();
  });

  it("opens no card popover for a card picture in a Phaser-hosted panel", () => {
    vi.useFakeTimers();
    const { app, phaser } = shell();
    const services = installPageServices(app);
    phaser.dispatchEvent(
      new CustomEvent("mc-card-hover", {
        bubbles: true,
        detail: { cardId: "x", rect: { left: 1, top: 1, width: 80, height: 100, x: 1, y: 1 } },
      }),
    );
    vi.advanceTimersByTime(1000);
    expect(services.hover.shownFor).toBeNull();
    services.dispose();
    vi.useRealTimers();
  });

  it("draws the page's card popover at the scale couch mode draws the page", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app, outlet } = shell();
    Object.defineProperty(outlet, "offsetWidth", { value: 1280 });
    Object.defineProperty(outlet, "offsetHeight", { value: 720 });
    outlet.getBoundingClientRect = () => new DOMRect(0, 0, 1920, 1080);
    const services = installPageServices(app);
    // 270px tall on screen, 180px on the page: small enough there to be worth enlarging.
    outlet.dispatchEvent(
      new CustomEvent("mc-card-hover", { detail: { cardId: "01001a", rect: new DOMRect(150, 150, 190, 270) } }),
    );
    await vi.advanceTimersByTimeAsync(1000);
    const popover = document.querySelector<HTMLElement>(".mc-hover-popover")!;
    popover.querySelector("img")!.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(services.hover.shownFor).toBe("01001a");
    expect(popover.style.transform).toBe("scale(1.5)");
    services.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("opens a DOM popover for an overlay's card picture only while the canvas is hidden (#1149)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app } = shell();
    const layer = document.createElement("div");
    app.append(layer);
    let canvasHidden = false;
    const services = installPageServices(app, window, () => true, { layer, allowed: () => canvasHidden });
    const hover = (): void => {
      layer.dispatchEvent(
        new CustomEvent("mc-card-hover", {
          bubbles: true,
          detail: { cardId: "01001a", rect: { left: 100, top: 100, width: 80, height: 112, x: 100, y: 100 } },
        }),
      );
    };
    const end = (): void => {
      layer.dispatchEvent(new CustomEvent("mc-card-hover-end", { bubbles: true, detail: { cardId: "01001a" } }));
    };
    const shown = (): HTMLElement[] =>
      [...document.querySelectorAll<HTMLElement>(".mc-overlay-hover-popover")].filter(
        (p) => p.style.display === "block",
      );
    const load = async (): Promise<void> => {
      for (const img of document.querySelectorAll(".mc-overlay-hover-popover img"))
        img.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(0);
    };

    hover();
    vi.advanceTimersByTime(1000);
    await load();
    expect(shown()).toHaveLength(0);
    end();
    vi.advanceTimersByTime(1000);

    canvasHidden = true;
    hover();
    vi.advanceTimersByTime(1000);
    await load();
    expect(shown()).toHaveLength(1);
    // The page's own popover stays out of it: the overlay's picture is not in the outlet.
    expect(services.hover.shownFor).toBeNull();
    // One page popover keeps the class the page's specs and tools look for.
    expect(document.querySelectorAll(".mc-hover-popover")).toHaveLength(1);
    services.dispose();
    expect(document.querySelectorAll(".mc-hover-popover, .mc-overlay-hover-popover")).toHaveLength(0);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows an overlay's large card picture too, as the canvas popover did (#1149)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app } = shell();
    const layer = document.createElement("div");
    app.append(layer);
    const services = installPageServices(app, window, () => true, { layer, allowed: () => true });
    layer.dispatchEvent(
      new CustomEvent("mc-card-hover", {
        bubbles: true,
        detail: { cardId: "01001a", rect: { left: 100, top: 100, width: 180, height: 256, x: 100, y: 100 } },
      }),
    );
    vi.advanceTimersByTime(1000);
    for (const img of document.querySelectorAll(".mc-overlay-hover-popover img")) img.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector<HTMLElement>(".mc-overlay-hover-popover")!.style.display).toBe("block");
    services.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows a pack's card the base pool lacks, and keeps the Hero card popover setting (#1149)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app } = shell();
    const layer = document.createElement("div");
    app.append(layer);
    const services = installPageServices(app, window, () => true, { layer, allowed: () => true });
    const popover = (): HTMLElement => document.querySelector<HTMLElement>(".mc-overlay-hover-popover")!;
    const hover = async (cardId: string): Promise<void> => {
      layer.dispatchEvent(
        new CustomEvent("mc-card-hover", {
          bubbles: true,
          detail: { cardId, rect: { left: 100, top: 100, width: 80, height: 112, x: 100, y: 100 } },
        }),
      );
      vi.advanceTimersByTime(1000);
      popover().querySelector("img")?.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(0);
    };
    const end = (cardId: string): void => {
      layer.dispatchEvent(new CustomEvent("mc-card-hover-end", { bubbles: true, detail: { cardId } }));
      vi.advanceTimersByTime(1000);
    };

    await hover("pack-ally");
    expect(popover().style.display, "a pack's card").toBe("block");
    end("pack-ally");

    hoverCards.settings.hoverHeroCard = false;
    await hover("01001a");
    expect(popover().style.display, "the hero popover is off").toBe("none");
    end("01001a");
    hoverCards.settings.hoverHeroCard = true;
    await hover("01001a");
    expect(popover().style.display, "and on again").toBe("block");

    services.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("loads no scan for an overlay's picture while the canvas popover draws it (#1149)", () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app } = shell();
    const layer = document.createElement("div");
    app.append(layer);
    let hidden = false;
    const services = installPageServices(app, window, () => true, { layer, allowed: () => hidden });
    const img = (): HTMLImageElement => document.querySelector<HTMLImageElement>(".mc-overlay-hover-popover img")!;
    const hover = (): void => {
      layer.dispatchEvent(
        new CustomEvent("mc-card-hover", {
          bubbles: true,
          detail: { cardId: "pack-ally", rect: { left: 100, top: 100, width: 80, height: 112, x: 100, y: 100 } },
        }),
      );
    };
    hover();
    vi.advanceTimersByTime(1000);
    expect(img().getAttribute("src"), "the canvas is up: nothing asked for").toBeNull();
    // Turned eligible, then not, while the mouse rests: still nothing.
    hidden = true;
    hover();
    hidden = false;
    vi.advanceTimersByTime(1000);
    expect(img().getAttribute("src")).toBeNull();
    services.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("closes an overlay's popover when a panel closes or opens, or the canvas comes back (#1149)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("innerWidth", 1920);
    vi.stubGlobal("innerHeight", 1080);
    const { app } = shell();
    const mcApp = document.createElement("mc-app");
    mcApp.setAttribute("data-canvas", "hidden");
    document.body.append(mcApp);
    const layer = document.createElement("div");
    const panel = document.createElement("div");
    layer.append(panel);
    app.append(layer);
    const services = installPageServices(app, window, () => true, { layer, allowed: () => true });
    const popover = (): HTMLElement => document.querySelector<HTMLElement>(".mc-overlay-hover-popover")!;
    const shown = async (): Promise<string> => {
      panel.dispatchEvent(
        new CustomEvent("mc-card-hover", {
          bubbles: true,
          detail: { cardId: "pack-ally", rect: { left: 100, top: 100, width: 80, height: 112, x: 100, y: 100 } },
        }),
      );
      vi.advanceTimersByTime(1000);
      popover().querySelector("img")?.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(0);
      return popover().style.display;
    };

    expect(await shown()).toBe("block");
    layer.append(document.createElement("div"));
    await vi.advanceTimersByTimeAsync(0);
    expect(popover().style.display, "another panel opened over it").toBe("none");

    expect(await shown()).toBe("block");
    mcApp.removeAttribute("data-canvas");
    await vi.advanceTimersByTimeAsync(0);
    expect(popover().style.display, "the canvas is shown again").toBe("none");

    mcApp.setAttribute("data-canvas", "hidden");
    await vi.advanceTimersByTimeAsync(0);
    expect(await shown()).toBe("block");
    panel.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(popover().style.display, "its panel closed").toBe("none");

    services.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("takes no key when no page has registered a stop, so Phaser-hosted screens keep their keyboard", () => {
    const { app } = shell();
    const services = installPageServices(app);
    const event = new KeyboardEvent("keydown", { code: "Tab", key: "Tab", cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    const escape = new KeyboardEvent("keydown", { code: "Escape", key: "Escape", cancelable: true });
    window.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
    services.dispose();
  });

  it("removes everything on dispose", () => {
    const { app, outlet } = shell();
    installPageServices(app).dispose();
    expect(document.querySelector(".mc-focus-ring, .mc-hover-popover")).toBeNull();
    const request = new FocusServiceRequest();
    outlet.dispatchEvent(request);
    expect(request.service).toBeNull();
    expect(FOCUS_SERVICE_EVENT).toBe("mc-focus-service");
  });
});
