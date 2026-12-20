// @vitest-environment happy-dom
/**
 * Play online's Live now row menu through the mounted route (#1598): the open menu's items join the route's stop order, a
 * closed one leaves it, and focus follows. The real page, model and stop reading run; the flow is a stand-in that does what
 * the real one does with a toggle (`scenes/online/online-flow.test.ts` covers that), the focus service records its calls.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  store: null as null | { liveMenu: string | null; changed: () => void },
  rooms: null as null | ((rooms: unknown[]) => void),
  sets: [] as string[][],
  focused: [] as string[],
}));
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/online.js", () => ({
  whenOnlineVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => ({}),
  visitScreenHost: () => ({ alive: () => true, runningKeys: () => [] }),
}));
vi.mock("../../../../scenes/online/online-flow.js", () => ({
  OnlineFlow: class {
    constructor(deps: { store: { liveMenu: string | null; changed: () => void } }) {
      h.store = deps.store;
    }
    begin(): void {}
    heard(detail: { type: string; row?: string }): void {
      if (detail.type === "live-menu-toggle") h.store!.liveMenu = h.store!.liveMenu === detail.row ? null : detail.row!;
      else if (detail.type === "live-menu") h.store!.liveMenu = null;
      h.store!.changed();
    }
  },
}));
vi.mock("../../../../platform/live-servers.js", () => ({
  watchListedRooms: (onRooms: (rooms: unknown[]) => void) => {
    h.rooms = onRooms;
    return { stop: () => undefined, refresh: () => undefined };
  },
  mixesLiveServers: () => false,
  canMixLiveServers: () => false,
}));
vi.mock("../../../../scenes/online/online-closed-notice.js", () => ({ showClosedNotice: () => undefined }));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    glyph() {
      return null;
    }
    reset(): void {}
    settled(): void {}
    dispose(): void {}
  },
}));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../../../services/focus/focus-stops.js", () => ({
  FocusStopsController: class {
    focused: string | null = null;
    constructor(_host: unknown, _read: unknown) {}
    set(stops: { id: string }[]): void {
      h.sets.push(stops.map((s) => s.id));
    }
    focus(key: string): void {
      this.focused = key;
      h.focused.push(key);
    }
  },
}));
vi.mock("../../../../services/focus/focus-hooks.js", () => ({
  installFocusHooks: () => undefined,
  viewportBox: (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  },
}));
vi.mock("../../../../services/overlay-layer.js", () => ({ PAGE_LIVE_EVENT: "page-live", pageHeld: () => false }));
vi.mock("../../../../platform/lan-support.js", () => ({ canFindLan: () => false, canHostLan: () => false }));
vi.mock("../../../../platform/recent-rooms.js", () => ({ recentRooms: () => [], recentRoomsOfBoth: () => [] }));
vi.mock("../../../../platform/room.js", () => ({ onlineName: () => "Gareth" }));
vi.mock("../../../../platform/room-server.js", () => ({ roomServerSetting: () => "" }));
vi.mock("../../../../view/settings-rows.js", () => ({ roomServerHostOf: () => "" }));
vi.mock("../../../../ui/art-backdrop.js", () => ({ backdropUrl: () => null }));
vi.mock("../../../../ui/campaign-chrome.js", () => ({
  campaignFrameOf: () => ({ width: 1000, height: 700, phone: false, formFactor: "desktop" }),
}));
vi.mock("../../../../scenes/online/online-seat-offer.js", () => ({ seatOfferRoom: () => null }));
vi.mock("../../../../dom/hint-glyph.js", () => ({ hintGlyphOf: () => null }));
vi.mock("../../../../scenes/online/online-seat-sync.js", () => ({ askSyncForSeat: async () => undefined }));
vi.mock("../../../../scenes/online/online-hidden.js", () => ({
  currentLiveHidden: () => ({ rooms: new Set(), hosts: new Map(), serverHost: "" }),
}));
vi.mock("../../../../platform/room-build.js", () => ({
  thisRoomBuild: () => ({ appVersion: "1.9.0", contentVersion: "p1" }),
}));
vi.mock("../../../../sync/sync-events.js", () => ({ onSyncApplied: () => () => undefined }));
vi.mock("../../../../router/app-router.js", () => ({ appRouter: () => ({ current: { scene: "online" } }) }));

afterEach(() => {
  document.body.replaceChildren();
  h.waiting.length = 0;
  h.sets.length = 0;
  h.focused.length = 0;
  h.store = null;
  h.rooms = null;
});

const { McOnlineRoute } = await import("../McOnlineRoute.js");
const { onlineEvent } = await import("../../../../components/online/shared/online-events.types.js");

const ROW = "live:ABC234:join";
const entry = {
  code: "ABC234",
  host: "Gareth",
  hostId: "acct1",
  mode: "host" as const,
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
  build: { appVersion: "1.9.0", contentVersion: "p1" },
};

const settle = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0));
};

async function mount() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 700 });
  const route = new McOnlineRoute();
  document.body.append(route);
  h.waiting.shift()!({
    scene: { cameras: { main: { on: () => undefined, off: () => undefined } } },
    data: {},
  });
  await settle();
  h.rooms!([entry]);
  await settle();
  return route;
}

const lastStops = (): string[] => h.sets.at(-1) ?? [];

describe("McOnlineRoute: a Live now row menu", () => {
  it("puts the open menu's items into the stop order, focuses the first, and drops them on close", async () => {
    const route = await mount();
    expect(lastStops()).toContain(`${ROW}:menu`);
    expect(lastStops().some((id) => id.startsWith(`${ROW}:menu:`))).toBe(false);
    const page = route.querySelector("mc-online-page")!;
    page.dispatchEvent(onlineEvent({ type: "live-menu-toggle", row: ROW }));
    await settle();
    expect(lastStops()).toEqual(expect.arrayContaining([`${ROW}:menu:hide-room`, `${ROW}:menu:report`]));
    expect(h.focused.at(-1)).toBe(`${ROW}:menu:hide-room`);
    // The "⋯" chip again closes it, and focus goes back to the chip.
    page.dispatchEvent(onlineEvent({ type: "live-menu-toggle", row: ROW }));
    await settle();
    expect(lastStops().some((id) => id.startsWith(`${ROW}:menu:`))).toBe(false);
    expect(h.focused.at(-1)).toBe(`${ROW}:menu`);
  });

  it("closes through the store after Report and sends focus to the row's chip", async () => {
    const route = await mount();
    const page = route.querySelector("mc-online-page")!;
    page.dispatchEvent(onlineEvent({ type: "live-menu-toggle", row: ROW }));
    await settle();
    page.dispatchEvent(
      onlineEvent({ type: "live-menu", action: "report", target: "ABC234", place: "official:ABC234" }),
    );
    await settle();
    expect(lastStops().some((id) => id.startsWith(`${ROW}:menu:`))).toBe(false);
    expect(h.focused.at(-1)).toBe(`${ROW}:menu`);
  });

  it("sends focus to the row's own stop after Show this room again", async () => {
    const route = await mount();
    const page = route.querySelector("mc-online-page")!;
    page.dispatchEvent(onlineEvent({ type: "live-menu-toggle", row: ROW }));
    await settle();
    // Focus is on the menu's first item (the stand-in tracks it), as when the item is pressed.
    page.dispatchEvent(
      onlineEvent({ type: "live-menu", action: "show-room", target: "ABC234", place: "official:ABC234" }),
    );
    await settle();
    expect(h.focused.at(-1)).toBe(ROW);
  });

  it("drops an open menu when its room leaves the list", async () => {
    const route = await mount();
    route.querySelector("mc-online-page")!.dispatchEvent(onlineEvent({ type: "live-menu-toggle", row: ROW }));
    await settle();
    h.rooms!([]);
    await settle();
    expect(h.store!.liveMenu).toBeNull();
    expect(lastStops().some((id) => id.startsWith(`${ROW}:menu:`))).toBe(false);
  });
});
