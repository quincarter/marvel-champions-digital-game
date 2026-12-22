import type { AdminAddressTest, AdminMe, AdminSettings } from "../api/admin-api.types.js";
import { type AdminCommand, type AdminSnapshot, FIRST_SNAPSHOT, type NetworkView } from "../protocol/admin-protocol.js";
import { AdminHost } from "./admin-host.js";

const NOW = 1_800_000_000_000;
const OWNER = { name: "admin", role: "owner", disabled: false, mustChange: false, toSetUp: false } as AdminMe;
const SETTINGS: AdminSettings = {
  name: "Attic",
  reach: "internet",
  address: "https://rooms.example.com",
  password: "open sesame",
  join: "name",
  canConfirm: true,
  locked: {},
  homeAddresses: [],
  inContainer: true,
  liveList: true,
  findable: false,
  canBeFound: false,
  findPortTaken: false,
  roomsNeedPassword: false,
  welcome: "",
  modRule: "any",
  chosenMods: [],
  roomLimits: {
    maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
    roomsPerIpPerDay: { value: 50, default: 50, min: 1, max: 10_000 },
    roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
  },
  proxy: false,
  origins: null,
  port: 8787,
  checkUpdates: true,
  version: "1.9.0",
  isRelease: true,
};
const TEST: AdminAddressTest = {
  address: SETTINGS.address,
  at: NOW,
  checks: [
    { key: "name", result: "ok", to: ["198.51.100.24"] },
    { key: "https", result: "ok" },
    { key: "server", result: "ok" },
    { key: "live", result: "failed" },
    { key: "proxy", result: "skipped" },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { date: new Date(NOW).toUTCString() } });

/** A server with settings and an address test that waits until the test lets it answer. */
function setUp(user: AdminMe = OWNER) {
  const state = {
    settings: { ...SETTINGS } as AdminSettings,
    asked: [] as string[],
    /** Waiting test answers, newest last. */
    tests: [] as ((response: Response) => void)[],
    testSignals: [] as AbortSignal[],
    patch: null as (() => Response) | null,
    /** What was asked to change, as sent. */
    changes: [] as unknown[],
    down: false,
  };
  const fetch = async (path: string, init: RequestInit): Promise<Response> => {
    const at = `${init.method} ${path}`;
    state.asked.push(at);
    if (at === "PATCH /api/settings") state.changes.push(JSON.parse(init.body as string));
    if (state.down && at === "POST /api/network/test") throw new TypeError("Failed to fetch");
    switch (at) {
      case "GET /api/server":
        return json({ name: "Attic" });
      case "GET /api/me":
        return json({ user });
      case "GET /api/rooms":
        return json({ rooms: [] });
      case "GET /api/settings":
        return json(state.settings);
      case "PATCH /api/settings": {
        if (state.patch) return state.patch();
        state.settings = { ...state.settings, ...JSON.parse(init.body as string) };
        return json(state.settings);
      }
      case "POST /api/network/test":
        state.testSignals.push(init.signal!);
        return new Promise((resolve, reject) => {
          state.tests.push(resolve);
          init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        });
      default:
        return json({ reason: "not-found" }, 404);
    }
  };
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const host = new AdminHost({
    fetch,
    now: () => NOW,
    post: ({ patch }) => void (shown = { ...shown, ...structuredClone(patch) }),
  });
  onTestFinished(() => host.dispose());
  const start = (language: "en" | "es" = "en") =>
    host.handle({ type: "start", language, route: { page: "network" }, visible: true });
  const send = (command: AdminCommand) => host.handle(command);
  const network = (): NetworkView | null => (shown.view?.page === "network" ? shown.view : null);
  /** Lets the waiting test answer. */
  const answer = async (body: unknown, status = 200, run = state.tests.length - 1) => {
    state.tests[run]!(json(body, status));
    await vi.advanceTimersByTimeAsync(0);
  };
  return { state, host, start, send, network, shown: () => shown, answer };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the network page", () => {
  it("is drawn for an owner from the settings, with nothing tested yet", async () => {
    const { start, network } = setUp();
    await start();
    expect(network()).toMatchObject({
      title: "Network",
      settings: { address: SETTINGS.address },
      test: { canTest: true, running: false, checks: [], button: "Test the address" },
    });
  });

  it("is not there for a moderator, who is never asked for the settings", async () => {
    const { start, state, network, shown } = setUp({ ...OWNER, role: "moderator" });
    await start();
    expect(network()).toBeNull();
    expect(shown().view).toBeNull();
    expect(state.asked).not.toContain("GET /api/settings");
  });

  it("runs one test at a time, says it is running, then shows what it found and offers another", async () => {
    const { start, send, network, state, answer } = setUp();
    await start();
    const first = send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    expect(network()!.test).toMatchObject({
      running: true,
      button: "Testing...",
      status: expect.stringContaining("15"),
    });
    await send({ type: "test-address" });
    expect(state.tests, "a second press while it runs asks nothing").toHaveLength(1);
    await answer(TEST);
    await first;
    expect(network()!.test).toMatchObject({
      running: false,
      button: "Test again",
      note: expect.stringContaining("phone"),
    });
    expect(network()!.test.checks.map(({ key, mark }) => [key, mark])).toEqual([
      ["name", "OK"],
      ["https", "OK"],
      ["server", "OK"],
      ["live", "Failed"],
      ["proxy", "Not tried"],
    ]);
  });

  it("drops results that Behind a proxy has made out of date, and keeps them through any other save", async () => {
    const { start, send, network, answer } = setUp();
    await start();
    const run = send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    await answer(TEST);
    await run;
    await send({ type: "save-settings", change: { liveList: false } });
    expect(network()!.test.checks).not.toEqual([]);
    await send({ type: "save-settings", change: { proxy: true } });
    expect(network()!.test).toMatchObject({ checks: [], button: "Test the address" });
  });

  it("does not test without a saved address", async () => {
    const { start, send, state, network } = setUp();
    state.settings = { ...SETTINGS, address: "" };
    await start();
    await send({ type: "test-address" });
    expect(state.tests).toHaveLength(0);
    expect(network()!.test).toMatchObject({ canTest: false, running: false });
  });

  it("says why a test was refused: one already runs, no address saved, or the server isn't there", async () => {
    const { start, send, network, answer } = setUp();
    await start();
    const refused = async (body: unknown, status: number) => {
      const run = send({ type: "test-address" });
      await vi.advanceTimersByTimeAsync(0);
      await answer(body, status);
      await run;
      return network()!.test;
    };
    expect(await refused({ reason: "busy" }, 409)).toMatchObject({
      running: false,
      error: expect.stringContaining("already running"),
    });
    expect(await refused({ reason: "no-address" }, 409)).toMatchObject({
      error: expect.stringContaining("Save an address"),
    });
    expect(await refused({}, 500)).toMatchObject({ error: expect.stringContaining("went wrong") });
    expect((await refused({}, 500)).checks, "nothing from before stays").toEqual([]);
  });

  it("says when the server did not answer", async () => {
    const { start, send, network, state } = setUp();
    await start();
    state.down = true;
    await send({ type: "test-address" });
    expect(network()!.test).toMatchObject({ running: false, error: expect.stringContaining("isn't answering") });
  });

  it("is cancelled by leaving the page, and its late answer shows nothing", async () => {
    const { start, send, network, state, answer } = setUp();
    await start();
    const run = send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    await send({ type: "route", route: { page: "overview" } });
    expect(state.testSignals[0]!.aborted).toBe(true);
    await run;
    await send({ type: "route", route: { page: "network" } });
    expect(network()!.test).toMatchObject({ running: false, checks: [], error: "" });
    // Another one can start at once.
    void send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    expect(state.tests).toHaveLength(2);
    await answer(TEST);
    expect(network()!.test.checks).toHaveLength(5);
  });

  it("drops a result that arrives after the address changed, and clears an old one", async () => {
    const { start, send, network, state, answer } = setUp();
    await start();
    const run = send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    await send({ type: "save-settings", change: { address: "https://other.example.com" } });
    expect(state.testSignals[0]!.aborted).toBe(true);
    expect(network()!.test).toMatchObject({ running: false, checks: [] });
    await run;
    expect(network()!.test.checks, "the old answer is not shown for the new address").toEqual([]);

    // A result that was shown goes with the address, too.
    void send({ type: "test-address" });
    await vi.advanceTimersByTimeAsync(0);
    await answer({ ...TEST, address: "https://other.example.com" });
    expect(network()!.test.checks).toHaveLength(5);
    await send({ type: "save-settings", change: { address: "https://third.example.com" } });
    expect(network()!.test.checks).toEqual([]);
    expect(network()!.test.button).toBe("Test the address");
  });
});

describe("the switches", () => {
  it("save on their own, and say so", async () => {
    const { start, send, network, shown, state } = setUp();
    await start();
    await send({ type: "save-settings", change: { liveList: false } });
    expect(state.settings.liveList).toBe(false);
    expect(network()!.liveList.on).toBe(false);
    expect(shown().form).toMatchObject({ field: "liveList", done: "Saved.", error: "", busy: false });
  });

  it("say so for Find on home network too", async () => {
    const { start, send, network, shown, state } = setUp();
    state.settings = { ...SETTINGS, reach: "home", findable: true, canBeFound: true };
    await start();
    expect(network()!.findable).toMatchObject({ on: true, locked: "" });
    await send({ type: "save-settings", change: { findable: false } });
    expect(network()!.findable.on).toBe(false);
    expect(shown().form).toMatchObject({ field: "findable", done: "Saved." });
  });

  it("send only what is new, so nothing another owner changed goes back", async () => {
    const { start, send, state } = setUp();
    await start();
    await send({ type: "save-settings", change: { proxy: true, liveList: true } });
    expect(state.changes).toEqual([{ proxy: true }]);
  });

  it("keep the old state when a save fails, and say which switch it was", async () => {
    const { start, send, network, shown, state } = setUp();
    await start();
    state.patch = () => json({ reason: "locked" }, 409);
    await send({ type: "save-settings", change: { proxy: true } });
    expect(network()!.proxy.on).toBe(false);
    expect(shown().form).toMatchObject({ field: "proxy", error: expect.stringMatching(/./), busy: false });
    state.patch = () => json({ reason: "oops" }, 500);
    await send({ type: "save-settings", change: { liveList: false } });
    expect(shown().form).toMatchObject({ field: "liveList" });
    expect(network()!.liveList.on).toBe(true);
  });

  it("show a proxy the server's environment sets as locked", async () => {
    const { start, state, network } = setUp();
    state.settings = { ...SETTINGS, proxy: true, locked: { proxy: "TRUST_PROXY" } };
    await start();
    expect(network()!.proxy).toMatchObject({ on: true, locked: expect.stringContaining("TRUST_PROXY") });
  });
});
