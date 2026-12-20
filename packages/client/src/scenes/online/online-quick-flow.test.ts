// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUICK_PICKS_KEY } from "../../platform/quick-match-picks.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import type { LiveListEntry } from "../../view/online-model.js";
import { QuickFlow, quickOffline } from "./online-quick-flow.js";
import type { QuickDeps } from "./quick-match.js";

const net = vi.hoisted(() => ({ cut: false }));
vi.mock("../../platform/live-servers.js", () => ({
  liveServers: () => [undefined],
  liveServerUrl: () => "https://sync.example",
}));
vi.mock("../../live/own-network.js", () => ({ cutOffFrom: () => net.cut }));
vi.mock("../../platform/room.js", () => ({
  joinRoom: vi.fn(),
  leaveRoom: vi.fn(),
  onRoomState: () => () => undefined,
  requestSeat: vi.fn(),
}));
vi.mock("../../platform/recent-rooms.js", () => ({ rememberRoom: vi.fn() }));

const room = (code: string): LiveListEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
});

function setup(search: QuickDeps) {
  const store = new OnlineStore();
  const calls = { seated: vi.fn(), hostWith: vi.fn(), confirm: vi.fn() };
  const flow = new QuickFlow({
    store,
    host: {} as never,
    alive: () => true,
    withName: (then) => then(),
    seated: calls.seated,
    hostWith: calls.hostWith,
    confirm: calls.confirm,
    search,
  });
  return { flow, store, ...calls };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  net.cut = false;
});

describe("QuickFlow", () => {
  it("opens and closes the panel and keeps the picks and the search in the store", () => {
    const { flow, store } = setup({ candidates: async () => [], tryRoom: vi.fn() });
    flow.heard({ type: "quick-open" });
    expect(store.quickOpen).toBe(true);
    flow.heard({ type: "quick-query", text: "rhi" });
    flow.heard({ type: "quick-pick", pick: "scenario", value: "rhino" });
    flow.heard({ type: "quick-pick", pick: "difficulty", value: "expert" });
    flow.heard({ type: "quick-pick", pick: "kind", value: "epic" });
    expect(store.quickQuery).toBe("rhi");
    expect(store.quick).toEqual({ scenario: "rhino", difficulty: "expert", kind: "epic" });
    flow.heard({ type: "quick-pick", pick: "kind", value: "campaign" });
    expect(store.quick.kind).toBeNull();
    flow.heard({ type: "quick-open" });
    expect(store.quickOpen).toBe(false);
  });

  it("says it needs the internet when offline, and searches nothing", () => {
    net.cut = true;
    const search = { candidates: vi.fn(), tryRoom: vi.fn() };
    const { flow, store } = setup(search as never);
    expect(quickOffline()).toBe(true);
    flow.heard({ type: "quick-go" });
    expect(store.message).toBe("Quick match needs the internet.");
    expect(store.busy).toBeNull();
    expect(search.candidates).not.toHaveBeenCalled();
  });

  it("looks for a seat, remembers the picks, and goes to the room that seated the player", async () => {
    const tryRoom = vi.fn(async (r: LiveListEntry) =>
      r.code === "BBBBBB" ? ("seated" as const) : ("failed" as const),
    );
    const { flow, store, seated } = setup({ candidates: async () => [room("AAAAAA"), room("BBBBBB")], tryRoom });
    flow.heard({ type: "quick-pick", pick: "scenario", value: "rhino" });
    flow.heard({ type: "quick-go" });
    expect(store.busy).toBe("quick");
    expect(JSON.parse(localStorage.getItem(QUICK_PICKS_KEY)!)).toMatchObject({ scenario: "rhino" });
    await settle();
    expect(store.busy).toBeNull();
    expect(seated).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: "BBBBBB" }));
  });

  it("offers to host a room with the picks when nothing fits, and hosts on yes", async () => {
    const { flow, store, confirm, hostWith, seated } = setup({
      candidates: async () => [room("AAAAAA")],
      tryRoom: async () => "failed",
    });
    flow.heard({ type: "quick-pick", pick: "difficulty", value: "expert" });
    flow.heard({ type: "quick-go" });
    await settle();
    expect(seated).not.toHaveBeenCalled();
    expect(store.busy).toBeNull();
    expect(confirm).toHaveBeenCalledOnce();
    const [title, body, yes, run] = confirm.mock.calls[0]!;
    expect(title).toBe("No open room fits");
    expect(body).toContain("Expert");
    expect(yes).toBe("Host a room");
    run();
    expect(hostWith).toHaveBeenCalledExactlyOnceWith({ scenario: null, difficulty: "expert", kind: null });
  });

  it("cancel stops the search and offers nothing", async () => {
    let finish: (r: "failed") => void = () => undefined;
    const { flow, store, confirm } = setup({
      candidates: async () => [room("AAAAAA")],
      tryRoom: () => new Promise((resolve) => (finish = resolve)),
    });
    flow.heard({ type: "quick-go" });
    await settle();
    flow.heard({ type: "quick-cancel" });
    expect(store.busy).toBeNull();
    finish("failed");
    await settle();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("ignores events that are not its own", () => {
    const { flow } = setup({ candidates: async () => [], tryRoom: vi.fn() });
    expect(flow.heard({ type: "host" })).toBe(false);
  });
});
