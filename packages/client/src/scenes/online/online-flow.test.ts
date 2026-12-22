// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { SessionStore } from "../../store/session-store.js";
import { setBeforeResume } from "../../store/resume-hook.js";
import { SCENES } from "../keys.js";
import { forgetRoom } from "../../platform/recent-rooms.js";
import { hostRoom, joinRoom as joinRoomReal, rejoinRoom } from "../../platform/room.js";
import { declinePassword, setPasswordWait } from "../../platform/room-password.js";
import type { RejoinData } from "../rejoin.js";
import type { RoomServerData } from "../room-server.js";
import { OnlineFlow } from "./online-flow.js";

const room = vi.hoisted(() => ({
  listener: null as null | ((state: Record<string, unknown>) => void),
  left: vi.fn(),
  state: {} as Record<string, unknown>,
}));
const session = vi.hoisted(() => ({
  guidedRun: false,
  store: {
    resume: null as unknown as (id: string, options?: { signal?: AbortSignal }) => Promise<boolean>,
    state: { status: "ready", game: null } as { status: string; game: unknown; error?: string },
  },
}));

vi.mock("../../platform/room.js", () => ({
  hostRoom: vi.fn(async () => undefined),
  joinRoom: vi.fn(async () => undefined),
  rejoinRoom: vi.fn(async () => undefined),
  leaveRoom: (options?: unknown) => room.left(options),
  onlineName: () => "Bob",
  onRoomState: (fn: (state: Record<string, unknown>) => void) => {
    room.listener = fn;
    return () => {
      room.listener = null;
    };
  },
  onRejoinGame: () => () => undefined,
  roomState: () => room.state,
}));
const bind = vi.hoisted(() => ({ hostCampaignRun: vi.fn(async (_runId: string) => ({ ok: true })) }));
vi.mock("../../platform/campaign-room.js", () => bind);
const hostedRows = vi.hoisted(() => new Set<string>());
vi.mock("../../platform/recent-rooms.js", () => ({
  rememberRoom: vi.fn(),
  forgetRoom: vi.fn(),
  keepHostedRoom: vi.fn((code: string, _now: number, on: string) => void hostedRows.add(`${code} ${on}`)),
  isHostedRoom: (code: string, _now: number, on: string) => hostedRows.has(`${code} ${on}`),
  roomIsOver: (problem: string | null) => problem === "gone",
}));
vi.mock("../../platform/game-address.js", () => ({ clearGameAddress: vi.fn(), suppressGameAddress: vi.fn() }));
vi.mock("../../platform/room-address.js", () => ({
  clearRoomAddress: vi.fn(),
  roomAddressServer: () => mix.kept,
  roomAddressHost: () => mix.host,
}));
vi.mock("../../platform/seat-play.js", () => ({ leaveSeatGame: vi.fn() }));
vi.mock("../../guide/guide-store.js", () => ({ setGuideRunLevelOverride: vi.fn() }));
vi.mock("../../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://sync.example" }));
const server = vi.hoisted(() => ({ saved: "" }));
vi.mock("../../platform/room-server.js", () => ({
  roomServiceUrl: () => server.saved || "https://sync.example",
  roomServerSetting: () => server.saved,
  lanServerAt: async (url: string) => lan.at(url),
}));
const lan = vi.hoisted(() => ({
  find: true,
  server: "http://192.168.1.5:8790",
  start: vi.fn(async () => ({ url: "http://192.168.1.5:8790", release: () => lan.release() })),
  follow: vi.fn(),
  release: vi.fn((): void => {}),
  at: vi.fn((url: string): "lan" | "other" | "refused" => (url === "http://192.168.1.5:8790" ? "lan" : "other")),
}));
vi.mock("../../platform/lan.js", () => ({
  startLanHost: lan.start,
  followLanHost: lan.follow,
}));
vi.mock("../../platform/lan-support.js", () => ({ canFindLan: () => lan.find, canHostLan: () => lan.find }));
const mix = vi.hoisted(() => ({ set: vi.fn(), kept: undefined as string | undefined, host: false }));
vi.mock("../../platform/live-servers.js", () => ({
  liveServerUrl: (of: string) => (of === "official" ? "https://sync.example" : server.saved),
  setMixLiveServers: mix.set,
}));
vi.mock("../../session.js", () => ({ appSession: () => session }));
vi.mock("../resume-save.js", () => ({ resumeLocalSave: vi.fn(async () => null) }));

const joinRoom = vi.mocked(joinRoomReal);

function setup(alive = { up: true }) {
  const store = new OnlineStore();
  // `alive` is the scene behind the page; the visit is the page's own.
  const host = {
    launch: vi.fn(),
    leave: vi.fn(),
    stopOwn: vi.fn(),
    onceGame: vi.fn(() => () => undefined),
    isActive: () => false,
    alive: () => alive.up,
  };
  const visit = new RouteVisit();
  const serverChanged = vi.fn();
  const lanLook = vi.fn();
  const flow = new OnlineFlow({
    host: host as never,
    store,
    visit,
    restoreCode: () => undefined,
    serverChanged,
    lanLook,
  });
  flows.push(flow);
  return { serverChanged, lanLook, flow, store, host, alive, visit };
}

/** Every screen a test opened is closed after it, as the page does: none of them listens on into the next test. */
const flows: OnlineFlow[] = [];
afterEach(() => flows.splice(0).forEach((flow) => flow.stop()));

beforeEach(() => {
  server.saved = "";
  joinRoom.mockClear();
  vi.mocked(rejoinRoom).mockClear();
  room.listener = null;
  room.state = { connection: "idle", locked: false };
  hostedRows.clear();
  room.left.mockClear();
  bind.hostCampaignRun.mockClear();
});

describe("OnlineFlow with both servers' rooms listed (#1456)", () => {
  const MINE = "https://rooms.example";

  it("joins a row on its own server without asking, and leaves the server in use as it is", () => {
    server.saved = MINE;
    const { flow, host } = setup();
    flow.heard({ type: "live", target: "ABC234", server: "official" });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, "https://sync.example");
    expect(host.launch).not.toHaveBeenCalled();
    expect(server.saved).toBe(MINE);
  });

  it("forgets a room that is gone on the server it was on, even when the room never answered with one", () => {
    server.saved = MINE;
    const { flow } = setup();
    flow.heard({ type: "live", target: "ABC234", server: "official" });
    room.listener!({ connection: "ended", problem: "gone", role: "guest" });
    expect(forgetRoom).toHaveBeenLastCalledWith("ABC234", expect.any(Number), "https://sync.example");
  });

  it("offers no other server for a row's room that is gone: the row said where it was", () => {
    server.saved = MINE;
    const { flow, store } = setup();
    flow.heard({ type: "live", target: "ABC234", server: "official" });
    room.listener!({ connection: "ended", problem: "not-found", role: "guest" });
    expect(store.message).not.toBeNull();
    expect(store.elsewhere).toBeNull();
  });

  it("goes back after a reload to the server the room was on, or the one in use when the tab does not know", () => {
    server.saved = MINE;
    mix.kept = "https://sync.example";
    setup().flow.begin({ rejoin: "ABC234" });
    expect(rejoinRoom).toHaveBeenLastCalledWith("ABC234", undefined, "https://sync.example");
    // Another tab changed the server while this one was in its room.
    mix.kept = "https://before.example";
    setup().flow.begin({ rejoin: "ABC234" });
    expect(rejoinRoom).toHaveBeenLastCalledWith("ABC234", undefined, "https://before.example");
    mix.kept = undefined;
    setup().flow.begin({ rejoin: "ABC234" });
    expect(rejoinRoom).toHaveBeenLastCalledWith("ABC234", undefined, undefined);
  });

  it("lists the other server's rooms at a press, but not while a room is opening", () => {
    const { flow, serverChanged, store } = setup();
    flow.heard({ type: "both", on: true });
    expect(mix.set).toHaveBeenCalledExactlyOnceWith(true);
    expect(serverChanged).toHaveBeenCalledOnce();
    store.busy = "join";
    flow.heard({ type: "both", on: false });
    expect(mix.set).toHaveBeenCalledOnce();
  });
});

describe("OnlineFlow with LAN games (#956)", () => {
  const LAN = lan.server;
  const settled = () => new Promise((done) => setTimeout(done, 0));
  beforeEach(() => {
    lan.find = true;
    lan.start.mockClear();
    lan.follow.mockClear();
    lan.release.mockClear();
    vi.mocked(hostRoom).mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("hosts on this computer's own server, with no connection, and leaves the room server as it is", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const { flow, store } = setup();
    flow.heard({ type: "host-lan" });
    expect(store.busy).toBe("host-lan");
    await settled();
    expect(hostRoom).toHaveBeenCalledExactlyOnceWith(undefined, LAN);
    expect(lan.follow).toHaveBeenCalledExactlyOnceWith(LAN);
    expect(server.saved).toBe("");
  });

  it("says why when the server does not start, and hosts nothing after Back", async () => {
    lan.start.mockRejectedValueOnce(new Error("no"));
    const failed = setup();
    failed.flow.heard({ type: "host-lan" });
    await settled();
    expect(failed.store.busy).toBeNull();
    expect(failed.store.message).not.toBeNull();
    const left = setup();
    left.flow.heard({ type: "host-lan" });
    left.flow.back();
    await settled();
    expect(hostRoom).not.toHaveBeenCalled();
    expect(lan.release).toHaveBeenCalledOnce();
  });

  it("hosts once, on the newer start, when Back and host again come before it has started", async () => {
    const { flow } = setup();
    flow.heard({ type: "host-lan" });
    flow.back();
    flow.heard({ type: "host-lan" });
    await settled();
    expect(hostRoom).toHaveBeenCalledOnce();
    // The first start's release, which the second one makes harmless (`platform/lan.ts`).
    expect(lan.release).toHaveBeenCalledOnce();
  });

  it("drops what a home server answers once the player has gone on to another room", async () => {
    const { flow, store, host } = setup();
    flow.startJoin("ABC234", "http://192.168.1.9:8787");
    flow.back();
    flow.startJoin("XYZ789");
    await settled();
    expect(store.busy).toBe("join");
    expect(host.launch).not.toHaveBeenCalled();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("XYZ789", undefined, undefined);
  });

  it("says so when the browser may not use the network, and asks nothing", async () => {
    lan.at.mockReturnValueOnce("refused");
    const { flow, store, host } = setup();
    flow.startJoin("ABC234", LAN);
    await settled();
    expect(store).toMatchObject({ busy: null, message: expect.stringContaining("Chrome or Edge") });
    expect(host.launch).not.toHaveBeenCalled();
    expect(joinRoom).not.toHaveBeenCalled();
  });

  it("joins a LAN row on its own server with no connection", () => {
    vi.stubGlobal("navigator", { onLine: false });
    const { flow, host } = setup();
    flow.heard({ type: "lan", target: "ABC234", url: LAN });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, LAN);
    expect(host.launch).not.toHaveBeenCalled();
  });

  it("finds a typed code among the LAN games first, and any other on the server in use", () => {
    const listed = setup();
    listed.store.lan = [{ code: "ABC234", url: LAN } as never];
    listed.store.code = "ABC234";
    listed.flow.heard({ type: "join" });
    expect(joinRoom).toHaveBeenLastCalledWith("ABC234", undefined, LAN);
    const other = setup();
    other.store.lan = [{ code: "ABC234", url: LAN } as never];
    other.store.code = "XYZ789";
    other.flow.heard({ type: "join" });
    expect(joinRoom).toHaveBeenLastCalledWith("XYZ789", undefined, undefined);
  });

  it("joins a link to a LAN game's server at once, and asks about any other server at home", async () => {
    const { flow, host } = setup();
    flow.startJoin("ABC234", LAN);
    await settled();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, LAN);
    expect(host.launch).not.toHaveBeenCalled();
    const home = setup();
    home.flow.startJoin("ABC234", "http://192.168.1.9:8787");
    await settled();
    expect(home.host.launch).toHaveBeenCalledExactlyOnceWith(SCENES.roomServer, expect.anything());
    expect(joinRoom).toHaveBeenCalledOnce();
  });

  it("joins on a LAN game's server the player let through late, for that room alone", async () => {
    // The host's firewall was still asking when the link was opened, so the server question came up.
    const { flow, host } = setup();
    flow.startJoin("ABC234", "http://192.168.1.9:8787");
    await settled();
    const [, data] = host.launch.mock.calls[0]!;
    (data as RoomServerData).onDone("http://192.168.1.9:8787");
    await settled();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, "http://192.168.1.9:8787");
    expect(server.saved).toBe("");
  });

  it("joins by link in a browser too, which can't look for LAN games", async () => {
    lan.find = false;
    const { flow } = setup();
    flow.startJoin("ABC234", LAN);
    await settled();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, LAN);
  });

  it("follows its LAN server again after a reload, as the room's host only", () => {
    mix.kept = LAN;
    setup().flow.begin({ rejoin: "ABC234" });
    expect(lan.follow).not.toHaveBeenCalled();
    mix.host = true;
    setup().flow.begin({ rejoin: "ABC234" });
    expect(lan.follow).toHaveBeenCalledExactlyOnceWith(LAN);
    mix.kept = undefined;
    mix.host = false;
  });

  it("says what works where also while a room is opening, and takes that down on the way into the room", async () => {
    const { flow, store, host } = setup();
    flow.heard({ type: "host-lan" });
    expect(store.busy).toBe("host-lan");
    flow.heard({ type: "lan-support" });
    expect(host.launch).toHaveBeenCalledExactlyOnceWith(SCENES.lanSupport);
    await settled();
    expect(host.stopOwn).not.toHaveBeenCalledWith(SCENES.lanSupport);
    room.listener!({ connection: "connected", role: "host", code: "ABC234", server: LAN });
    expect(host.stopOwn).toHaveBeenCalledWith(SCENES.lanSupport);
    expect(host.leave).toHaveBeenCalledExactlyOnceWith(SCENES.roomLobby);
  });

  it("looks for LAN games when asked to", () => {
    const { flow, lanLook } = setup();
    flow.heard({ type: "lan-look" });
    expect(lanLook).toHaveBeenCalledOnce();
  });
});

describe("OnlineFlow continuing a closed room's game in single player", () => {
  function deferredResume() {
    let finish: () => void = () => undefined;
    const resume = vi.fn(
      (_id: string, _options?: { signal?: AbortSignal }) =>
        new Promise<boolean>((resolve) => {
          finish = () => resolve(true);
        }),
    );
    session.store.resume = resume;
    return { resume, finish: () => finish() };
  }

  it("holds Host, Join, Back and a second Continue while the resume runs, then opens the board", async () => {
    session.store.state = { status: "ready", game: null };
    const { flow, host, store } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    flow.heard({ type: "host" } as never);
    flow.heard({ type: "join" } as never);
    flow.heard({ type: "back" } as never);
    flow.heard({ type: "live", target: "ABC123" } as never);
    void flow.continueSingle("g2");
    hostedRows.add("ABC234 https://sync.example");
    flow.heard({ type: "live", target: "ABC234" });
    expect(rejoinRoom, "nor a room this device hosts").not.toHaveBeenCalled();
    expect(store.busy).toBeNull();
    expect(resume.resume).toHaveBeenCalledTimes(1);
    expect(host.leave).not.toHaveBeenCalled();
    resume.finish();
    await done;
    expect(host.leave).toHaveBeenCalledWith(SCENES.board);
    // The block is over: Back works again.
    flow.heard({ type: "back" } as never);
    expect(host.leave).toHaveBeenLastCalledWith(SCENES.title);
  });

  it("a failed resume says so, leaves nothing blocked and navigates nowhere", async () => {
    session.store.state = { status: "failed", game: null };
    const { flow, host, store } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    resume.finish();
    await done;
    expect(store.message).not.toBeNull();
    expect(host.leave).not.toHaveBeenCalled();
    flow.heard({ type: "host" } as never);
    expect(store.busy).toBe("host");
  });

  it("a resume that answers after the page's visit ended navigates nowhere", async () => {
    session.store.state = { status: "ready", game: null };
    const { flow, host, visit } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    visit.end();
    resume.finish();
    // The guarded await rejects with the visit's end, which the flow swallows: the call settles, quietly.
    await expect(done).resolves.toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("hands the resume the visit's signal, so the shared store drops it with the page", () => {
    session.store.state = { status: "ready", game: null };
    const { flow, visit } = setup();
    const resume = deferredResume();
    void flow.continueSingle("g1");
    expect(resume.resume.mock.calls[0]![1]?.signal).toBe(visit.signal);
  });

  it("a deferred resume followed by a new session operation never installs the stale game (#1106 review)", async () => {
    const landed: string[] = [];
    let release: () => void = () => undefined;
    // Device sync is slow: the resume is queued on the shared store, not yet at the host.
    setBeforeResume(() => new Promise<void>((resolve) => (release = resolve)));
    const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
    const shared = new SessionStore({
      subscribe: () => () => undefined,
      resume: async (id: string) => (landed.push(id), update),
      start: async () => (landed.push("start"), update),
    } as never);
    const previous = session.store;
    session.store = shared as never;
    try {
      const { flow, host, visit } = setup();
      const done = flow.continueSingle("g1");
      // A forced route change ends the page, and another screen starts a game on the same session.
      visit.end();
      const started = shared.start({ scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 } as never);
      release();
      await Promise.all([done, started]);
      expect(landed).toEqual(["start"]);
      expect(host.leave).not.toHaveBeenCalled();
    } finally {
      session.store = previous;
      setBeforeResume(null);
    }
  });
});

describe("OnlineFlow waiting for the room", () => {
  it("goes on to the lobby once the room is connected, once", () => {
    const { flow, host, store } = setup();
    flow.host();
    expect(store.busy).toBe("host");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
    // The listener is gone: a second answer opens nothing more.
    expect(room.listener).toBeNull();
  });

  it("says why a room that ended could not open, and leaves the room", () => {
    const { flow, host, store } = setup();
    flow.host();
    room.listener?.({ connection: "ended", problem: "unavailable" });
    expect(store.busy).toBeNull();
    expect(store.message).not.toBeNull();
    expect(room.left).toHaveBeenCalled();
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("does nothing for an answer that arrives after the page is gone", () => {
    const { flow, host, store, alive } = setup();
    flow.host();
    alive.up = false;
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).not.toHaveBeenCalled();
    expect(store.busy).toBe("host");
  });

  it("binds the run to the room it opened, then shows the lobby (Continue online)", async () => {
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby));
    expect(bind.hostCampaignRun).toHaveBeenCalledWith("run-7");
  });

  it("still shows the lobby when the run could not be bound, so its run picker can try again", async () => {
    bind.hostCampaignRun.mockRejectedValueOnce(new Error("lobby"));
    const { flow, host } = setup();
    flow.begin({ intent: "host", hostRun: "run-7" });
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby, { bindFailed: "error" }));
  });

  it("tells the lobby why the room refused the run (a missing pack here)", async () => {
    bind.hostCampaignRun.mockResolvedValueOnce({ ok: false, reason: "mods" } as never);
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby, { bindFailed: "mods" }));
  });

  it("says nothing when a newer pick superseded the bind", async () => {
    bind.hostCampaignRun.mockResolvedValueOnce({ ok: false, reason: "superseded" } as never);
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby));
  });

  it("does not bind a run for a plain host", () => {
    const { flow, host } = setup();
    flow.host();
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
    expect(bind.hostCampaignRun).not.toHaveBeenCalled();
  });

  it("leaves the lobby alone when Back was pressed while the run was binding", async () => {
    let finish: () => void = () => undefined;
    bind.hostCampaignRun.mockImplementationOnce(
      () => new Promise<{ ok: boolean }>((resolve) => (finish = () => resolve({ ok: true }))),
    );
    const { flow, host, store } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    flow.heard({ type: "back" } as never);
    expect(store.busy).toBeNull();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.leave).not.toHaveBeenCalledWith(SCENES.roomLobby);
  });

  it("the visit's end drops the listener", () => {
    const { flow, visit } = setup();
    flow.host();
    visit.end();
    expect(room.listener).toBeNull();
  });
});

describe("OnlineFlow and the room server (#1456)", () => {
  const THERE = "https://rooms.example.com";
  const prompt = (host: ReturnType<typeof setup>["host"]) => {
    const call = host.launch.mock.calls.find(([key]) => key === SCENES.roomServer);
    return (call?.[1] ?? null) as RoomServerData | null;
  };
  /** The player saves `address` in the prompt. */
  const save = (data: RoomServerData, address: string): void => {
    server.saved = address;
    data.onDone();
  };

  it("asks before a link's server is used, then joins there", () => {
    const { flow, host, serverChanged } = setup();
    flow.begin({ join: "ABC234", joinServer: THERE });
    expect(joinRoom).not.toHaveBeenCalled();
    const data = prompt(host)!;
    expect(data.ask).toEqual({ kind: "join", address: THERE, room: "ABC234" });
    save(data, THERE);
    expect(serverChanged).toHaveBeenCalledOnce();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, undefined);
  });

  it("asks about a server found on the network, and lists its rooms once it is saved (#1454)", () => {
    const { flow, host, serverChanged } = setup();
    flow.heard({ type: "lan-server", url: "http://192.168.1.6:8787" });
    const data = prompt(host)!;
    expect(data.ask).toEqual({ kind: "use", address: "http://192.168.1.6:8787" });
    expect(serverChanged).not.toHaveBeenCalled();
    save(data, "http://192.168.1.6:8787");
    expect(serverChanged).toHaveBeenCalledOnce();
    expect(joinRoom).not.toHaveBeenCalled();
  });

  it("joins nothing when the player cancels", () => {
    const { flow, host, store } = setup();
    flow.begin({ join: "ABC234", joinServer: THERE });
    prompt(host)!.onCancel?.();
    expect(joinRoom).not.toHaveBeenCalled();
    expect(store.code, "the room stays in the field").toBe("ABC234");
    expect(store.busy).toBeNull();
  });

  it("asks for the link's server again at Join after a cancel, until the code is edited", () => {
    const { flow, host } = setup();
    flow.begin({ join: "ABC234", joinServer: THERE });
    prompt(host)!.onCancel?.();
    host.launch.mockClear();
    flow.heard({ type: "join" });
    expect(prompt(host)!.ask).toEqual({ kind: "join", address: THERE, room: "ABC234" });
    expect(joinRoom).not.toHaveBeenCalled();
    prompt(host)!.onCancel?.();
    host.launch.mockClear();
    flow.heard({ type: "code", text: "ABC23" });
    flow.heard({ type: "code", text: "ABC234" });
    flow.heard({ type: "join" });
    expect(prompt(host)).toBeNull();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, undefined);
  });

  it("joins an official link on the official server without asking, also again after it failed", () => {
    server.saved = THERE;
    const { flow, host, store } = setup();
    flow.begin({ join: "ABC234", joinServer: "official" });
    expect(joinRoom).toHaveBeenLastCalledWith("ABC234", undefined, "https://sync.example");
    room.listener!({ connection: "ended", problem: "not-found", server: "https://sync.example" });
    expect(store.elsewhere, "the link said where the room was").toBeNull();
    flow.heard({ type: "join" });
    expect(joinRoom).toHaveBeenCalledTimes(2);
    expect(joinRoom).toHaveBeenLastCalledWith("ABC234", undefined, "https://sync.example");
    expect(host.launch).not.toHaveBeenCalled();
    expect(server.saved).toBe(THERE);
  });

  it("reads the server of a pasted official link", () => {
    server.saved = THERE;
    const { flow } = setup();
    flow.heard({ type: "code", text: "https://x.test/#join=ABC234&server=official" });
    flow.heard({ type: "join" });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, "https://sync.example");
  });

  it("stays on the server chosen under Try another server at the next Join", () => {
    const { flow, host } = setup();
    server.saved = THERE;
    flow.begin({ join: "ABC234", joinServer: THERE });
    room.listener!({ connection: "ended", problem: "not-found", server: THERE });
    flow.heard({ type: "elsewhere" });
    save(prompt(host)!, "https://other.example");
    room.listener!({ connection: "ended", problem: "full", server: "https://other.example" });
    host.launch.mockClear();
    flow.heard({ type: "join" });
    expect(prompt(host)).toBeNull();
    expect(joinRoom).toHaveBeenCalledTimes(3);
  });

  it("does not ask when the link's server is the one in use", () => {
    server.saved = THERE;
    const { flow, host } = setup();
    flow.begin({ join: "ABC234", joinServer: THERE });
    expect(prompt(host)).toBeNull();
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, undefined);
  });

  it("offers another server only for a code that was not found, and joins the same code there", () => {
    const { flow, host, store } = setup();
    flow.startJoin("ABC234");
    room.listener!({ connection: "ended", problem: "full", server: null });
    expect(store.elsewhere).toBeNull();
    flow.startJoin("ABC234");
    expect(store.elsewhere).toBeNull();
    room.listener!({ connection: "ended", problem: "not-found", server: null });
    expect(store.elsewhere).toBe("ABC234");
    joinRoom.mockClear();
    flow.heard({ type: "elsewhere" });
    const data = prompt(host)!;
    expect(data.ask).toEqual({ kind: "join", room: "ABC234" });
    save(data, THERE);
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, undefined);
  });

  it("drops the offer when the code is edited, so it never joins the old one", () => {
    const { flow, store } = setup();
    flow.heard({ type: "code", text: "ABC23X" });
    flow.heard({ type: "join" });
    room.listener!({ connection: "ended", problem: "not-found", server: null });
    expect(store.elsewhere).toBe("ABC23X");
    flow.heard({ type: "code", text: "ABC234" });
    expect(store.elsewhere).toBeNull();
    expect(store.message).toBeNull();
  });

  it("offers another server when a self-hosted one does not answer, but not when the official one does not", () => {
    const { flow, store } = setup();
    flow.startJoin("ABC234");
    room.listener!({ connection: "ended", problem: "unavailable", server: null });
    expect(store.elsewhere).toBeNull();
    server.saved = THERE;
    flow.startJoin("ABC234");
    room.listener!({ connection: "ended", problem: "unavailable", server: THERE });
    expect(store.elsewhere).toBe("ABC234");
    flow.startJoin("ABC234");
    expect(store.elsewhere).toBeNull();
    room.listener!({ connection: "ended", problem: "local-network", server: THERE });
    expect(store.elsewhere).toBe("ABC234");
  });

  it("changes the server from the page without joining anything", () => {
    const { flow, host, serverChanged } = setup();
    flow.heard({ type: "server" });
    const data = prompt(host)!;
    expect(data.ask).toBeUndefined();
    data.onDone();
    expect(serverChanged).not.toHaveBeenCalled();
    save(data, THERE);
    expect(serverChanged).toHaveBeenCalledOnce();
    expect(joinRoom).not.toHaveBeenCalled();
  });
});

describe("OnlineFlow on a server that wants its password", () => {
  const locked = { connection: "connecting", locked: true, role: "guest", server: "https://rooms.example" };
  const wait = { who: "room", server: locked.server } as const;

  it("goes on waiting for the room while the player types it, and to the lobby once the room answers", () => {
    const { flow, store, host } = setup();
    flow.begin({ rejoin: "ABC234" });
    room.listener!(locked);
    expect(store.busy).toBe("join");
    expect(host.stopOwn, "the Rejoining sheet makes way for the question").toHaveBeenCalledWith(SCENES.rejoin);
    room.listener!({ ...locked, locked: false, connection: "connected", code: "ABC234" });
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
  });

  it("gives a host who cancels a row to come back by as the host, whether they press Cancel or Back", () => {
    const asHost = { ...locked, role: "host", code: "ABC234" };
    const { flow, store } = setup();
    for (const cancel of [() => declinePassword(wait.server), () => flow.back()]) {
      hostedRows.clear();
      vi.mocked(rejoinRoom).mockClear();
      flow.begin({ rejoin: "ABC234" });
      room.state = asHost;
      setPasswordWait("room", wait.server);
      room.listener!(asHost);
      cancel();
      setPasswordWait("room", null);
      expect(store.busy).toBeNull();
      expect(room.left).toHaveBeenLastCalledWith({ keepRoom: true });

      server.saved = wait.server;
      flow.heard({ type: "live", target: "ABC234", server: "custom" });
      expect(rejoinRoom).toHaveBeenLastCalledWith("ABC234", undefined, wait.server);
      expect(joinRoom, "not as a guest").not.toHaveBeenCalled();
      flow.back();
    }
  });

  it("goes back to a room this device hosts as its host, by its code or its link too, on that server only", () => {
    const { flow, store } = setup();
    hostedRows.add(`ABC234 ${locked.server}`);
    server.saved = locked.server;
    for (const enter of [
      () => flow.begin({ join: "ABC234", joinServer: locked.server }),
      () => {
        store.code = "abc-234";
        flow.heard({ type: "join" });
      },
    ]) {
      vi.mocked(rejoinRoom).mockClear();
      enter();
      expect(rejoinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, locked.server);
      flow.back();
    }
    expect(joinRoom).not.toHaveBeenCalled();

    server.saved = "";
    flow.startJoin("ABC234");
    expect(joinRoom, "the same code elsewhere is another room").toHaveBeenCalledOnce();
    flow.back();
    server.saved = locked.server;
    flow.startJoin("ABC234-7K4PQ2");
    expect(joinRoom, "a claim code asks for someone's seat").toHaveBeenCalledTimes(2);
  });

  it("keeps a host's way back when the rejoin stops before the room worker looked, and gives a guest none", () => {
    const { flow, store } = setup();
    // The local network question is up (Android 17), or was refused: the state doesn't say whose room it is.
    const asking = { connection: "connecting", locked: false, role: "guest", code: null };
    const refused = { ...asking, connection: "ended", problem: "local-network", server: locked.server };
    mix.kept = locked.server;
    for (const mine of [true, false]) {
      mix.host = mine;
      for (const stop of [() => flow.back(), () => room.listener!((room.state = refused))]) {
        hostedRows.clear();
        flow.begin({ rejoin: "ABC234" });
        room.state = asking;
        stop();
        expect(store.busy).toBeNull();
        expect([...hostedRows]).toEqual(mine ? [`ABC234 ${locked.server}`] : []);
      }
    }
    mix.kept = undefined;
  });

  it("keeps a host's way back when the server doesn't answer: Cancel on the sheet, Back, and giving up", () => {
    const { flow, store, host } = setup();
    const trying = { ...locked, locked: false, role: "host", code: "ABC234" };
    const cancelSheet = () =>
      (
        host.launch.mock.calls.filter(([scene]) => scene === SCENES.rejoin).at(-1)![1] as Extract<
          RejoinData,
          { kind: "room" }
        >
      ).onCancel();
    const ended = { ...trying, connection: "ended", problem: "unavailable" };
    for (const stop of [cancelSheet, () => flow.back(), () => room.listener!((room.state = ended))]) {
      hostedRows.clear();
      flow.begin({ rejoin: "ABC234" });
      room.state = trying;
      room.listener!(trying);
      stop();
      expect(store.busy).toBeNull();
      expect(room.left).toHaveBeenLastCalledWith({ keepRoom: true });
      expect([...hostedRows]).toEqual([`ABC234 ${locked.server}`]);
    }

    room.state = trying;
    flow.host();
    flow.back();
    expect(room.left, "a room just being made is given up").toHaveBeenLastCalledWith({ keepRoom: false });

    const over = { ...trying, connection: "ended", problem: "gone" };
    hostedRows.clear();
    flow.begin({ rejoin: "ABC234" });
    room.listener!((room.state = over));
    expect(hostedRows.size, "nothing to go back to").toBe(0);
    expect(room.left).toHaveBeenLastCalledWith(undefined);
  });

  it("leaves the room and says why when the player cancels, and only for the room it waits for", () => {
    const { flow, store } = setup();
    flow.startJoin("ABC234");
    room.state = locked;
    room.listener!(locked);
    setPasswordWait("stream", wait.server);
    declinePassword(wait.server);
    expect(store.busy).toBe("join");
    setPasswordWait("room", wait.server);
    declinePassword(wait.server);
    expect(store.busy).toBeNull();
    expect(store.message).toContain("password");
    expect(hostedRows.size, "a guest has no room to keep").toBe(0);
    expect(room.left).toHaveBeenCalledExactlyOnceWith({ keepRoom: true });
    declinePassword(wait.server);
    expect(room.left, "nothing waits any more").toHaveBeenCalledOnce();
  });
});

describe("OnlineFlow continuing a seat from another device (#886)", () => {
  const OFFICIAL = "https://sync.example";

  it("Continue here joins the room with continueSeat, holding only the plain room code for forgetting it", () => {
    const { flow, store } = setup();
    flow.heard({ type: "continue", target: "ABC234" });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, OFFICIAL, { continueSeat: true });
    expect(store.busy).toBe("join");
    expect(store.joining).toBe("ABC234");
  });

  it("goes to the official server for it while a self-hosted one is in use, and leaves that one in use", () => {
    server.saved = "https://rooms.example";
    const { flow, host } = setup();
    flow.heard({ type: "continue", target: "ABC234" });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, OFFICIAL, { continueSeat: true });
    expect(host.launch).not.toHaveBeenCalled();
    expect(server.saved).toBe("https://rooms.example");
  });

  it("keeps the claim code when the room is looked for on another server", () => {
    const { flow, host, store } = setup();
    flow.startJoin("ABC234-7K4PQ2");
    room.listener!({ connection: "ended", problem: "not-found", server: null });
    flow.heard({ type: "elsewhere" });
    server.saved = "https://rooms.example";
    (host.launch.mock.calls.at(-1)![1] as RoomServerData).onDone();
    expect(joinRoom).toHaveBeenCalledTimes(2);
    expect(joinRoom).toHaveBeenLastCalledWith("ABC234-7K4PQ2", undefined, undefined);
    expect(store.joining).toBe("ABC234");
  });

  it("does nothing while a room is opening", () => {
    const { flow, store } = setup();
    flow.host();
    flow.heard({ type: "continue", target: "ABC234" });
    expect(joinRoom).not.toHaveBeenCalled();
    expect(store.busy).toBe("host");
  });

  it("keeps a claim code out of the remembered room: a typed pair joins as it is, joining holds the room's code", () => {
    const { flow, store } = setup();
    flow.startJoin("ABC234-7K4PQ2");
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234-7K4PQ2", undefined, undefined);
    expect(store.joining).toBe("ABC234");
  });
});
