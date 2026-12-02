// @vitest-environment happy-dom
/**
 * The shared campaign route, with the scene hand-off and the screen stubbed: it starts its screen on the hand-off, starts
 * nothing for a page that goes in the same tick, waits for its own hand-off when put back, paints at the page's size, and
 * a load that finishes after the page left draws nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Every screen start, counted. */
  starts: 0,
  /** What the screen painted, per paint. */
  paints: [] as { phone: boolean; width: number }[],
  /** The screen's pending load, and the draws it asked for after it. */
  loads: [] as ((value: string) => void)[],
  lateDraws: 0,
  /** The last visit's host, the stops its page draws, and whether the screen keeps the card popover away. */
  host: null as null | {
    draw(): void;
    navigate(go: () => Promise<boolean>): Promise<boolean>;
    readonly stops: ReadonlyMap<string, unknown>;
  },
  stopKeys: ["a"] as string[],
  hoverBlocked: false,
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => ({}),
  visitScreenHost: () => ({ alive: () => true, runningKeys: () => [], stopOwn: () => undefined }),
}));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../../../scenes/campaign/briefing/hints.js", () => ({
  BriefingHints: class {
    glyph(): null {
      return null;
    }
    dispose(): void {}
  },
}));

const { McCampaignRoute } = await import("../McCampaignRoute.js");
const { PAGE_LIVE_EVENT } = await import("../../../../services/overlay-layer.js");

class TestPage extends HTMLElement {
  model: unknown = null;
}
customElements.define("mc-test-campaign-page", TestPage);
declare global {
  interface HTMLElementTagNameMap {
    "mc-test-campaign-page": TestPage;
  }
}

const slot = { when: () => new Promise((resolve) => h.waiting.push(resolve)) };

class TestRoute extends McCampaignRoute<"mc-test-campaign-page", object> {
  protected override readonly campaign = {
    sceneKey: "TestScene",
    visits: slot as never,
    tag: "mc-test-campaign-page" as const,
    background: "#fff",
    start: ({ host }: { host: { load: Function; draw(): void } }) => {
      h.starts++;
      h.host = host as never;
      void (
        host.load("run", () => new Promise<string>((resolve) => h.loads.push(resolve))) as Promise<{
          status: string;
        }>
      ).then((outcome) => {
        if (outcome.status !== "ok") return;
        h.lateDraws++;
        host.draw();
      });
      return {
        paint: (page: TestPage, _leases: unknown, frame: { phone: boolean; width: number }) => {
          page.model = frame;
          page.replaceChildren(
            ...h.stopKeys.map((key) => {
              const button = document.createElement("button");
              button.dataset.stop = key;
              button.textContent = key;
              return button;
            }),
          );
          h.paints.push({ phone: frame.phone, width: frame.width });
        },
        focus: () => ({}),
        hoverBlocked: () => h.hoverBlocked,
      };
    },
  } as never;
}
customElements.define("mc-test-campaign-route", TestRoute);

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  h.waiting.length = 0;
  h.loads.length = 0;
  h.paints.length = 0;
  h.starts = 0;
  h.lateDraws = 0;
  h.host = null;
  h.stopKeys = ["a"];
  h.hoverBlocked = false;
  document.body.removeAttribute("inert");
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

function mount(): TestRoute {
  const route = new TestRoute();
  Object.defineProperty(route, "clientWidth", { value: 390 });
  Object.defineProperty(route, "clientHeight", { value: 844 });
  document.body.append(route);
  return route;
}

describe("McCampaignRoute", () => {
  it("starts the screen when the scene hands the visit over, and paints at the page's size", async () => {
    const route = mount();
    expect(route.ready).toBe(false);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    await route.updateComplete;
    expect(h.starts).toBe(1);
    expect(route.ready).toBe(true);
    expect(route.dataset.scene).toBe("TestScene");
    expect(route.querySelector("mc-test-campaign-page")).not.toBeNull();
    expect(h.paints.at(-1)).toEqual({ phone: true, width: 390 });
  });

  it("starts nothing when the page goes in the same tick as its hand-off", async () => {
    const route = mount();
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.starts).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when put back in the same tick, and starts on its own", async () => {
    const route = mount();
    const first = h.waiting.shift()!;
    first({ scene, data: {} });
    route.remove();
    document.body.append(route);
    await flush();
    expect(h.starts).toBe(0);
    expect(route.ready).toBe(false);
    expect(h.waiting).toHaveLength(1);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.starts).toBe(1);
    expect(route.ready).toBe(true);
  });

  it("a load that finishes after the page left draws nothing", async () => {
    const route = mount();
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    await route.updateComplete;
    const painted = h.paints.length;
    route.remove();
    h.loads.shift()!("late");
    await flush();
    expect(h.lateDraws).toBe(0);
    expect(h.paints.length).toBe(painted);
  });

  it("a load that finishes while the page is up draws it again", async () => {
    const route = mount();
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    await route.updateComplete;
    const painted = h.paints.length;
    h.loads.shift()!("now");
    await flush();
    await route.updateComplete;
    expect(h.lateDraws).toBe(1);
    expect(h.paints.length).toBeGreaterThan(painted);
  });

  const started = async (): Promise<TestRoute> => {
    const route = mount();
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    return route;
  };

  it("takes no press while a hand-over is pending", async () => {
    const route = await started();
    const pressed = vi.fn();
    route.querySelector("button")!.addEventListener("pointerdown", pressed);
    route.querySelector("button")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(pressed).toHaveBeenCalledTimes(1);
    void h.host!.navigate(() => new Promise<boolean>(() => undefined));
    route.querySelector("button")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("keeps the card popover away while the screen says so", async () => {
    const route = await started();
    const heard = vi.fn();
    document.body.addEventListener("mc-card-hover", heard);
    const hover = (): boolean =>
      route.querySelector("button")!.dispatchEvent(new CustomEvent("mc-card-hover", { bubbles: true, composed: true }));
    hover();
    h.hoverBlocked = true;
    hover();
    document.body.removeEventListener("mc-card-hover", heard);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("a zero-size pass drops the stops and ends the render turn settling, and a wider pass rebuilds them", async () => {
    const route = await started();
    expect([...h.host!.stops.keys()]).toEqual(["a"]);
    // A draw is asked for, and the page measures zero before its turn settles.
    h.stopKeys = ["b"];
    h.host!.draw();
    route.size = { width: 0, height: 0 };
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([...h.host!.stops.keys()]).toEqual([]);
    expect(route.querySelector("mc-test-campaign-page")).toBeNull();
    // A page event from the screen while hidden registers nothing either.
    window.dispatchEvent(new Event(PAGE_LIVE_EVENT));
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([...h.host!.stops.keys()]).toEqual([]);
    route.size = { width: 390, height: 844 };
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([...h.host!.stops.keys()]).toEqual(["b"]);
  });

  it("keeps the stops it had while held under an overlay, and reads them again once it is live", async () => {
    const route = await started();
    expect([...h.host!.stops.keys()]).toEqual(["a"]);
    // A DOM overlay makes the page's container inert (`services/overlay-layer.ts`).
    document.body.setAttribute("inert", "");
    h.stopKeys = ["b"];
    h.host!.draw();
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([...h.host!.stops.keys()]).toEqual(["a"]);
    document.body.removeAttribute("inert");
    window.dispatchEvent(new Event(PAGE_LIVE_EVENT));
    await route.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([...h.host!.stops.keys()]).toEqual(["b"]);
  });
});
