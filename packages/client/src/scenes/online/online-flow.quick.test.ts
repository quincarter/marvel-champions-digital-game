// @vitest-environment happy-dom
/** Quick match through the flow (#1599): the offer to host with the picks, an account for a listed official room, the lobby that lists it. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { OnlineFlow } from "./online-flow.js";

const world = vi.hoisted(() => ({
  server: "https://rooms.example" as string,
  pass: null as "account" | "code" | null,
  accounts: true,
  listener: null as null | ((state: unknown) => void),
  hang: false,
  rooms: [] as unknown[],
}));
const spies = vi.hoisted(() => ({
  applied: vi.fn(),
  confirm: vi.fn(),
  hostRoom: vi.fn(),
  leaveRoom: vi.fn(),
  rejoinRoom: vi.fn(),
}));

vi.mock("../../platform/room-server.js", () => ({
  roomServiceUrl: () => world.server,
  roomServerSetting: () => world.server,
  lanServerAt: async () => "lan",
}));
vi.mock("../../platform/room.js", () => ({
  hostRoom: spies.hostRoom,
  joinRoom: vi.fn(),
  rejoinRoom: spies.rejoinRoom,
  requestSeat: vi.fn(),
  leaveRoom: spies.leaveRoom,
  onlineName: () => "Bob",
  onRoomState: (listener: (state: unknown) => void) => {
    world.listener = listener;
    return () => undefined;
  },
  onRejoinGame: () => () => undefined,
  roomState: () => ({}),
}));
vi.mock("../../platform/live-servers.js", () => ({
  liveServers: () => [undefined],
  liveServerUrl: () => world.server,
  setMixLiveServers: vi.fn(),
}));
vi.mock("../../live/own-network.js", () => ({ cutOffFrom: () => false, onOwnNetwork: () => false }));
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
vi.mock("../../platform/live-match.js", () => ({
  matchCandidates: () => (world.hang ? new Promise(() => undefined) : Promise.resolve(world.rooms)),
  matchDeps: () => ({}),
}));
vi.mock("./online-quick-host.js", () => ({ applyQuickHostPicks: spies.applied }));
vi.mock("../end-turn-confirm.js", () => ({ askToConfirm: spies.confirm }));
vi.mock("../room-lobby/lobby-listing.js", () => ({
  listingDeps: () => ({ storage: {}, service: "https://sync.example", fetch: vi.fn(), accounts: world.accounts }),
  isOfficialRoomServer: (server: string | null, service: string | null) => server === service,
}));
vi.mock("../../sync/server-pass.js", () => ({ serverPassVia: () => world.pass }));

const picks = { scenario: "rhino", difficulty: "expert" as const, kind: "standard" as const };

function setup() {
  const store = new OnlineStore();
  const host = { launch: vi.fn(), leave: vi.fn(), stopOwn: vi.fn(), alive: () => true, getScene: vi.fn() };
  const flow = new OnlineFlow({
    host: host as never,
    store,
    visit: new RouteVisit(),
    restoreCode: () => undefined,
    serverChanged: vi.fn(),
    lanLook: vi.fn(),
  });
  return { flow, store, host };
}

/** Presses Find a seat with nothing listed, then answers the offer to host with Yes; resolves once the offer's box has been raised. */
async function noRoomFits(flow: OnlineFlow, store: OnlineStore): Promise<void> {
  store.quick = picks;
  flow.heard({ type: "quick-go" });
  await vi.waitFor(() => expect(spies.confirm).toHaveBeenCalled());
}

beforeEach(() => {
  world.server = "https://rooms.example";
  world.pass = null;
  world.accounts = true;
  world.listener = null;
  world.hang = false;
  world.rooms = [];
  vi.clearAllMocks();
});

describe("OnlineFlow: Quick match (#1599)", () => {
  it("opens and closes its panel through the page's events, and Back leaves a search", () => {
    const { flow, store } = setup();
    flow.heard({ type: "quick-open" });
    expect(store.quickOpen).toBe(true);
    store.busy = "quick";
    flow.back();
    expect(store.busy).toBeNull();
  });

  it("Back during a seat try cancels it: the room being tried is left", async () => {
    world.rooms = [
      { code: "ABC234", host: "Ann", mode: "strict", seatsTaken: 1, seatsTotal: 2, started: false, updatedAt: 1 },
    ];
    const { flow, store } = setup();
    store.quick = picks;
    flow.heard({ type: "quick-go" });
    await vi.waitFor(() => expect(world.listener).not.toBeNull());
    spies.leaveRoom.mockClear();
    flow.back();
    expect(spies.leaveRoom).toHaveBeenCalledWith();
    expect(store.busy).toBeNull();
  });

  it("an abandoned host-with-picks leaves its picks behind: a later LAN host or rejoin gets none of them", () => {
    const { flow, store, host } = setup();
    flow.host(undefined, picks);
    flow.back();
    expect(store.busy).toBeNull();
    host.leave.mockClear();
    flow.begin({ rejoin: "ABC234" });
    world.listener!({ connection: "connected", role: "host", code: "ABC234", server: world.server });
    expect(spies.applied).not.toHaveBeenCalled();
    expect(host.leave).toHaveBeenCalledWith(expect.anything());
    expect(host.leave.mock.calls[0]).toHaveLength(1);
  });

  it("ends a search when the visit ends: nothing is left looking, and no offer comes after", async () => {
    world.hang = true;
    const { flow, store } = setup();
    store.quick = picks;
    flow.heard({ type: "quick-go" });
    expect(store.busy).toBe("quick");
    flow.stop();
    expect(store.busy).toBeNull();
    await Promise.resolve();
    expect(spies.confirm).not.toHaveBeenCalled();
  });

  it("on a self-hosted server hosts at once with the picks, sets the table and lists the room in its lobby", async () => {
    const { flow, host } = setup();
    flow.host(undefined, picks);
    expect(spies.hostRoom).toHaveBeenCalledOnce();
    world.listener!({ connection: "connected", role: "host", code: "ABC234", server: world.server });
    expect(spies.applied).toHaveBeenCalledExactlyOnceWith(picks);
    expect(host.leave).toHaveBeenCalledWith(expect.anything(), { listOnOpen: true });
  });

  it("offers to host with the picks when nothing is listed, and hosts with them on yes (a self-hosted server)", async () => {
    const { flow, store } = setup();
    await noRoomFits(flow, store);
    const [title, body, yes, run] = spies.confirm.mock.calls[0]!.slice(1);
    expect([title, yes]).toEqual(["No open room fits", "Host a room"]);
    expect(body).toContain("Expert");
    run();
    expect(spies.hostRoom).toHaveBeenCalledOnce();
  });

  it("says only the mode is set when a difficulty was picked with Any scenario", async () => {
    const { flow, store } = setup();
    store.quick = { scenario: null, difficulty: "expert", kind: "epic" };
    flow.heard({ type: "quick-go" });
    await vi.waitFor(() => expect(spies.confirm).toHaveBeenCalled());
    expect(spies.confirm.mock.calls[0]![2]).toContain("only the mode is set");
  });

  it("a listed room on the official server needs an account: without one the offer sends to Account instead of hosting", async () => {
    world.server = "https://sync.example";
    const { flow, store, host } = setup();
    await noRoomFits(flow, store);
    spies.confirm.mock.calls[0]![4]();
    expect(spies.hostRoom).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(spies.confirm).toHaveBeenCalledTimes(2));
    expect(spies.confirm.mock.calls[1]![1]).toBe("Listing needs an account");
    spies.confirm.mock.calls[1]![4]();
    expect(host.leave).toHaveBeenCalledWith(expect.anything(), { from: expect.anything() });
  });

  it("with an account on the official server it hosts", async () => {
    world.server = "https://sync.example";
    world.pass = "account";
    const { flow, store } = setup();
    await noRoomFits(flow, store);
    spies.confirm.mock.calls[0]![4]();
    expect(spies.hostRoom).toHaveBeenCalledOnce();
  });

  it("a plain Host a room applies no picks and does not list", () => {
    const { flow, host } = setup();
    flow.host();
    world.listener!({ connection: "connected", role: "host", code: "ABC234", server: world.server });
    expect(spies.applied).not.toHaveBeenCalled();
    expect(host.leave).toHaveBeenCalledWith(expect.anything());
    expect(host.leave.mock.calls[0]).toHaveLength(1);
  });
});
