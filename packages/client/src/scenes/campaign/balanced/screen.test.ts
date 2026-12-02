// @vitest-environment happy-dom
/**
 * The Balanced screen of one visit: the choice (Normal, Rebalance, the toggles), Continue carrying it to the Roster,
 * Back, the credit link, the focus rules and the keyboard / pad start on Play as normal.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  device: "mouse" as string,
  opened: [] as string[],
}));

vi.mock("../../../platform/input-device.js", () => ({ inputDevice: () => ({ mode: h.device }) }));
vi.mock("../../../platform/platform.js", () => ({ openExternal: (url: string) => h.opened.push(url) }));
vi.mock("../../../views/balanced/mc-balanced-page/mc-balanced-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ balancedPageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { BALANCED_EVENT } = await import("../../../components/balanced/balanced.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { BALANCED_CREDIT } = await import("../../../view/campaign-balanced-model.js");
const { SCENES } = await import("../../keys.js");
const { startBalancedScreen } = await import("./screen.js");

afterEach(() => {
  h.requests.length = 0;
  h.opened.length = 0;
  h.accept = true;
  h.device = "mouse";
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

interface Painted {
  choice: { balanced: boolean; toggles: string[] };
  expert: boolean;
  campaignId: string;
}

function open(data: { campaignId: string; expertCampaign?: boolean } = { campaignId: "gmw" }) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-balanced-page"];
  const redraw = vi.fn();
  const focused: (string | null)[] = [];
  const host = new RoutedCampaignHost<"mc-balanced-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async (fn) => {
      fn();
      return true;
    },
    focus: { focus: (key) => void focused.push(key), focused: null },
    stops: () => new Map(),
  });
  const view = startBalancedScreen({
    scene: {} as never,
    data,
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(BALANCED_EVENT, { detail }));
  return { visit, host, view, page, painted, press, redraw, focused };
}

describe("the Balanced screen", () => {
  it("starts on Play as normal for the campaign and its Expert flag", () => {
    const { painted } = open({ campaignId: "gmw", expertCampaign: true });
    expect(painted()).toMatchObject({
      campaignId: "gmw",
      expert: true,
      choice: { balanced: false, toggles: [] },
    });
  });

  it("Rebalance and a toggle change the choice and draw again; the same mode twice does nothing", async () => {
    const { press, painted, redraw, view } = open();
    press({ type: "mode", balanced: false });
    expect(redraw).not.toHaveBeenCalled();
    press({ type: "mode", balanced: true });
    expect(painted().choice.balanced).toBe(true);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(view.arrange?.(["back", "mode-normal", "toggle-spacePirates", "cta"])).toContain("toggle-spacePirates");
    press({ type: "toggle", id: "spacePirates" });
    expect(painted().choice.toggles).toEqual(["spacePirates"]);
    press({ type: "toggle", id: "spacePirates" });
    expect(painted().choice.toggles).toEqual([]);
    press({ type: "mode", balanced: false });
    // Back on Normal the toggles leave the walk.
    expect(view.arrange?.(["back", "mode-normal", "toggle-spacePirates", "cta"])).not.toContain("toggle-spacePirates");
  });

  it("Continue on Normal goes to the Roster with no balanced start; Expert is carried", async () => {
    const { press } = open({ campaignId: "gmw", expertCampaign: true });
    press({ type: "continue" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignRoster, data: { campaignId: "gmw", expertCampaign: true } }]);
  });

  it("Continue on Rebalance carries the toggles", async () => {
    const { press } = open();
    press({ type: "mode", balanced: true });
    press({ type: "toggle", id: "spacePirates" });
    press({ type: "continue" });
    await flush();
    expect(h.requests).toEqual([
      { key: SCENES.campaignRoster, data: { campaignId: "gmw", balanced: { toggles: ["spacePirates"] } } },
    ]);
  });

  it("Back leaves for the Cover once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignCover, data: { campaignId: "gmw" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("the credit opens the write-up", () => {
    const { press } = open();
    press({ type: "credit" });
    expect(h.opened).toEqual([BALANCED_CREDIT.url]);
  });

  it("B goes back, Start continues, and paging scrolls the body", async () => {
    const { view, page } = open();
    const scrollBy = vi.fn();
    (page as unknown as { scroller: unknown }).scroller = { scrollBy };
    const focus = view.focus();
    expect(focus.primary?.()).toBe("cta");
    focus.onPage?.(1);
    focus.onScroll?.(0, 30, 16);
    expect(scrollBy.mock.calls).toEqual([[{ top: 400 }], [{ top: 30 }]]);
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignCover);
  });

  it("a keyboard or pad starts on Play as normal; a mouse starts with no ring", async () => {
    h.device = "pad";
    const pad = open();
    await flush();
    expect(pad.focused).toEqual(["mode-normal"]);
    h.device = "keyboard";
    expect(open().focused).toEqual(["mode-normal"]);
    h.device = "mouse";
    expect(open().focused).toEqual([]);
  });

  it("a press after the page went draws nothing", () => {
    const { visit, press, redraw } = open();
    visit.end();
    press({ type: "mode", balanced: true });
    expect(redraw).not.toHaveBeenCalled();
  });
});
