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
          h.paints.push({ phone: frame.phone, width: frame.width });
        },
        focus: () => ({}),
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
});
