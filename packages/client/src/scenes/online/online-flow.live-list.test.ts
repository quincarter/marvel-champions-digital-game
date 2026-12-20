// @vitest-environment happy-dom
/** Live now's search, filters and row menus through the flow (#1598): the store changes, and nothing touches a room. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { DEFAULT_LIVE_FILTERS } from "../../view/live-filters.js";
import { HIDDEN_HOST_PREFIX, HIDDEN_ROOM_PREFIX } from "../../platform/live-hidden.js";
import { OnlineFlow } from "./online-flow.js";

const ext = vi.hoisted(() => ({ open: vi.fn() }));
const server = vi.hoisted(() => ({ saved: "" }));
vi.mock("../../platform/platform.js", () => ({ openExternal: ext.open }));
vi.mock("../../platform/room-server.js", () => ({
  roomServiceUrl: () => server.saved || "https://sync.example",
  roomServerSetting: () => server.saved,
  lanServerAt: async () => "lan",
}));
vi.mock("../../platform/room.js", () => ({
  hostRoom: vi.fn(),
  joinRoom: vi.fn(),
  rejoinRoom: vi.fn(),
  leaveRoom: vi.fn(),
  onlineName: () => "Bob",
  onRoomState: () => () => undefined,
  onRejoinGame: () => () => undefined,
  roomState: () => ({}),
}));
vi.mock("../../platform/live-servers.js", () => ({
  liveServerUrl: () => "https://sync.example",
  setMixLiveServers: vi.fn(),
}));
vi.mock("../../platform/lan.js", () => ({ startLanHost: vi.fn(), followLanHost: vi.fn() }));
vi.mock("../../platform/lan-support.js", () => ({ canFindLan: () => false, canHostLan: () => false }));
vi.mock("../../platform/recent-rooms.js", () => ({
  rememberRoom: vi.fn(),
  forgetRoom: vi.fn(),
  keepHostedRoom: vi.fn(),
  isHostedRoom: () => false,
  roomIsOver: () => false,
}));
vi.mock("../../platform/room-address.js", () => ({
  clearRoomAddress: vi.fn(),
  roomAddressServer: () => undefined,
  roomAddressHost: () => false,
}));
vi.mock("../../platform/seat-play.js", () => ({ leaveSeatGame: vi.fn() }));
vi.mock("../../guide/guide-store.js", () => ({ setGuideRunLevelOverride: vi.fn() }));
vi.mock("../../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://sync.example" }));
vi.mock("../../session.js", () => ({ appSession: () => ({}) }));
vi.mock("../resume-save.js", () => ({ resumeLocalSave: vi.fn(async () => null) }));
vi.mock("../../platform/campaign-room.js", () => ({ hostCampaignRun: vi.fn() }));

const entry = {
  code: "ABC234",
  host: "Gareth",
  hostId: "h".repeat(20),
  mode: "host" as const,
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
};
const menu = (action: "hide-room" | "hide-host" | "show-room" | "show-host" | "report", over = {}) =>
  ({
    type: "live-menu" as const,
    action,
    target: "ABC234",
    place: server.saved ? "rooms.example:ABC234" : "official:ABC234",
    ...over,
  }) as never;

function setup() {
  const store = new OnlineStore();
  store.live = [entry as never];
  const changed = vi.spyOn(store, "changed");
  const flow = new OnlineFlow({
    host: { launch: vi.fn(), leave: vi.fn(), stopOwn: vi.fn(), alive: () => true } as never,
    store,
    visit: new RouteVisit(),
    restoreCode: () => undefined,
    serverChanged: vi.fn(),
    lanLook: vi.fn(),
  });
  return { flow, store, changed };
}
const keys = (prefix: string): string[] => Object.keys(localStorage).filter((key) => key.startsWith(prefix));

beforeEach(() => {
  server.saved = "";
  localStorage.clear();
  ext.open.mockClear();
});
afterEach(() => localStorage.clear());

describe("OnlineFlow: Live now's list (#1598)", () => {
  it("opens the report form for an official room", () => {
    const { flow } = setup();
    flow.heard(menu("report"));
    expect(ext.open).toHaveBeenCalledOnce();
    expect(String(ext.open.mock.calls[0]![0])).toContain("ABC234");
  });

  it("reports nothing for a room on a self-hosted server", () => {
    server.saved = "https://rooms.example";
    const { flow } = setup();
    flow.heard(menu("report"));
    expect(ext.open).not.toHaveBeenCalled();
  });

  it("hides no host of a self-hosted server's listing", () => {
    server.saved = "https://rooms.example";
    const { flow } = setup();
    flow.heard(menu("hide-host", { hostId: entry.hostId }));
    expect(keys(HIDDEN_HOST_PREFIX)).toEqual([]);
  });

  it("hides a host of the official server, and reads the hidden set again after a hide and a show", () => {
    const { flow, store } = setup();
    flow.heard(menu("hide-host", { hostId: entry.hostId }));
    expect(keys(HIDDEN_HOST_PREFIX)).toHaveLength(1);
    expect(store.liveHidden.hosts.has(entry.hostId)).toBe(true);
    flow.heard(menu("hide-room"));
    expect(store.liveHidden.rooms.has("official:ABC234")).toBe(true);
    expect(keys(HIDDEN_ROOM_PREFIX)).toHaveLength(1);
    flow.heard(menu("show-room"));
    flow.heard(menu("show-host", { hostId: entry.hostId }));
    expect(store.liveHidden.rooms.size).toBe(0);
    expect(store.liveHidden.hosts.size).toBe(0);
  });

  it("keeps the search text when the filters are cleared", () => {
    const { flow, store } = setup();
    flow.heard({ type: "live-query", text: "gareth" });
    flow.heard({ type: "live-filter", patch: { seatsFree: true } });
    expect(store.liveFilters.seatsFree).toBe(true);
    flow.heard({ type: "live-clear" });
    expect(store.liveFilters).toEqual({ ...DEFAULT_LIVE_FILTERS, query: "gareth" });
  });

  it("owns the open menu in the store: a toggle opens and closes it, another row moves it, any menu action closes it", () => {
    const { flow, store, changed } = setup();
    flow.heard({ type: "live-menu-toggle", row: "live:ABC234:join" });
    expect(store.liveMenu).toBe("live:ABC234:join");
    flow.heard({ type: "live-menu-toggle", row: "live:XYZ789:join" });
    expect(store.liveMenu).toBe("live:XYZ789:join");
    flow.heard({ type: "live-menu-toggle", row: "live:XYZ789:join" });
    expect(store.liveMenu).toBeNull();
    flow.heard({ type: "live-menu-toggle", row: "live:ABC234:join" });
    changed.mockClear();
    flow.heard(menu("report"));
    expect(store.liveMenu).toBeNull();
    expect(changed).toHaveBeenCalled();
    flow.heard({ type: "live-menu-toggle", row: "live:ABC234:join" });
    flow.heard({ type: "live-filter", patch: { seatsFree: true } });
    expect(store.liveMenu).toBeNull();
  });
});
