import type {
  AdminBlock,
  AdminChatLine,
  AdminLogEntry,
  AdminMe,
  AdminPerson,
  AdminRoom,
} from "../api/admin-api.types.js";
import { UNATTENDED_HEADER } from "../api/admin-api.types.js";
import {
  type AdminCommand,
  type AdminSnapshot,
  type ChatLineView,
  FIRST_SNAPSHOT,
  type TableView,
} from "../protocol/admin-protocol.js";
import { AdminHost, POLL_MS } from "./admin-host.js";
import type { AnswerKeeper, KeptAnswers } from "./kept-answers.js";

const NOW = 1_800_000_000_000;
const OWNER = { name: "admin", role: "owner", disabled: false, mustChange: false, toSetUp: false } as AdminMe;

const person = (id: string, name: string, role: AdminPerson["role"] = "watcher"): AdminPerson => ({
  id,
  name,
  role,
  device: { platform: "web", form: "phone" },
  build: { appVersion: "1.7.0", contentVersion: "c1" },
  ping: 40,
  address: "192.168.1.20",
});

const room = (over: Partial<AdminRoom> = {}): AdminRoom => ({
  id: "r1",
  code: "ABC234",
  createdAt: NOW - 72 * 60_000,
  lastHostAt: NOW,
  mode: "standard",
  playMode: "strict",
  listed: true,
  locked: false,
  state: "playing",
  seats: [
    { id: "s1", holder: "p1", holderName: "Mara" },
    { id: "s2", holder: "p2", holderName: "Jonas" },
    { id: "s3" },
  ],
  people: [{ ...person("p1", "Mara", "host"), organizer: true }, person("p2", "Jonas"), person("p3", "Noor")],
  ...over,
});

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { date: new Date(NOW).toUTCString(), ...headers } });

/** The admin port as far as the host sees it, with the answers each test sets. */
function server(user: AdminMe | null) {
  const state = {
    user,
    rooms: [room()],
    blocks: [] as AdminBlock[],
    chat: [] as AdminChatLine[],
    down: false,
    asked: [] as string[],
    sent: [] as unknown[],
    /** What was asked without anybody having done anything. */
    unattended: [] as string[],
    answers: {} as Record<string, () => Response | Promise<Response>>,
  };
  const fetch = async (path: string, init: RequestInit): Promise<Response> => {
    const at = `${init.method} ${path}`;
    state.asked.push(at);
    if (new Headers(init.headers).has(UNATTENDED_HEADER)) state.unattended.push(at);
    if (init.body) state.sent.push(JSON.parse(init.body as string));
    if (state.down) throw new TypeError("Failed to fetch");
    const own = state.answers[at];
    if (own) return own();
    if (at === "GET /api/server") return json({ name: "Game night" });
    if (at === "POST /api/sign-in") return json({ user: (state.user = OWNER) });
    if (!state.user) return json({ reason: "signed-out" }, 401);
    switch (at) {
      case "GET /api/me":
        return json({ user: state.user });
      case "GET /api/rooms":
        return json({ rooms: state.rooms });
      case "GET /api/blocks":
        return json({ blocks: state.blocks });
      case "GET /api/rooms/r1/chat":
        return json({ lines: state.chat });
      case "GET /api/overview":
        return json({
          name: "Game night",
          version: "1.7.0",
          startedAt: NOW - 3_600_000,
          rooms: 1,
          people: 3,
          sockets: 3,
        });
      case "GET /api/log":
        return json({ entries: [{ id: 1, at: NOW, actor: "admin", action: "sign-in" } as AdminLogEntry] });
      case "POST /api/password":
        return json({ user: (state.user = { ...state.user, mustChange: false }) });
      case "POST /api/sign-out":
        state.user = null;
        return new Response(null, { status: 204 });
      default:
        return json({ reason: "not-found" }, 404);
    }
  };
  return { state, fetch };
}

/** In place of IndexedDB. */
function memory(kept: KeptAnswers | null = null) {
  const state = { kept };
  const keeper: AnswerKeeper = {
    read: async () => state.kept,
    write: async (answers) => void (state.kept = answers),
    clear: async () => void (state.kept = null),
  };
  return { state, keeper };
}

function setUp(user: AdminMe | null = OWNER, keeper?: AnswerKeeper) {
  const { state, fetch } = server(user);
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const patches: Partial<AdminSnapshot>[] = [];
  const host = new AdminHost({
    fetch,
    ...(keeper ? { keeper } : {}),
    now: () => NOW,
    post: ({ patch }) => {
      // Copied as a worker's message is, so a view that can't be posted fails here.
      patches.push(structuredClone(patch));
      shown = { ...shown, ...patch };
    },
  });
  onTestFinished(() => host.dispose());
  const start = (
    route: Extract<AdminCommand, { type: "start" }>["route"] = { page: "people" },
    language: "en" | "es" = "en",
  ) => host.handle({ type: "start", language, route, visible: true });
  const people = () => (shown.view?.page === "people" ? shown.view.people.rows.map((row) => row.cells[0]!.text) : null);
  return { state, host, start, patches, people, shown: () => shown };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the door", () => {
  it("asks for a sign-in under the server's own name, then asks nothing more until someone does", async () => {
    const { start, shown, state } = setUp(null);
    await start();
    expect(shown()).toMatchObject({ gate: "sign-in", serverName: "Game night", user: null, view: null });
    const before = state.asked.length;
    await vi.advanceTimersByTimeAsync(POLL_MS * 5);
    expect(state.asked).toHaveLength(before);
  });

  it("tells the server which questions the page asked by itself, until somebody does something", async () => {
    const { start, host, state } = setUp();
    await start({ page: "people" });
    expect(state.unattended).toEqual([]);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(state.unattended).toEqual(["GET /api/me", "GET /api/rooms", "GET /api/blocks"]);
    await host.handle({ type: "visible", visible: false });
    await host.handle({ type: "find-people", query: "mara", filter: "all" });
    state.unattended.length = 0;
    await host.handle({ type: "visible", visible: true });
    expect(state.unattended).toEqual([]);
    // A search asks nothing itself, so the next question carries the news.
    await host.handle({ type: "find-people", query: "jonas", filter: "all" });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(state.unattended).toEqual([]);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(state.unattended).toEqual(["GET /api/me", "GET /api/rooms", "GET /api/blocks"]);
  });

  it("keeps the players' password to the page: nothing of the settings waits for the next visit", async () => {
    const { state: kept, keeper } = memory();
    const { start, host, shown, state } = setUp(OWNER, keeper);
    const settings = {
      name: "Attic",
      reach: null,
      address: "",
      password: "open sesame",
      locked: {},
      homeAddresses: [],
      inContainer: false,
    };
    state.answers["GET /api/settings"] = () => json(settings);
    await start({ page: "settings" });
    await host.handle({ type: "route", route: { page: "overview" } });
    await host.handle({ type: "route", route: { page: "settings" } });
    expect(shown().view).toMatchObject({ page: "settings", settings });
    expect(kept.kept).not.toBeNull();
    expect(JSON.stringify(kept.kept)).not.toContain("open sesame");
    state.user = { ...OWNER, role: "moderator" };
    await host.handle({ type: "visible", visible: true });
    expect(shown().view).toBeNull();
  });

  it("takes a newer version off the page of an owner who no longer is one", async () => {
    const { start, host, shown, state } = setUp();
    const newer = { version: "1.10.0", url: "https://github.com/x", inContainer: true };
    const overview = { name: "Attic", version: "1.9.0", startedAt: NOW, rooms: 0, people: 0, sockets: 0 };
    state.answers["GET /api/overview"] = () => json({ ...overview, newer });
    await start({ page: "overview" });
    expect(shown().view).toMatchObject({ page: "overview", update: { command: expect.stringContaining("docker") } });
    state.user = { ...OWNER, role: "moderator" };
    // The rooms never answer, so what is drawn is what was already here.
    state.answers["GET /api/rooms"] = () => new Promise(() => {});
    void host.handle({ type: "visible", visible: true });
    await vi.advanceTimersByTimeAsync(1);
    expect(shown().view).toMatchObject({ page: "overview", update: null, activity: null });
  });

  it("goes on asking after a refused save, also for a page opened while it was on its way", async () => {
    const { start, host, shown, state } = setUp();
    const settings = { name: "Attic", reach: null, address: "", password: "open sesame", locked: {} };
    state.answers["GET /api/settings"] = () => json({ ...settings, homeAddresses: [], inContainer: false });
    let answer!: (response: Response) => void;
    state.answers["PATCH /api/settings"] = () => new Promise((resolve) => (answer = resolve));
    const refused = () => answer(json({ reason: "password-short" }, 400));
    await start({ page: "settings" });
    const first = host.handle({ type: "save-settings", change: { password: "short" } });
    refused();
    await first;
    expect(shown().form).toMatchObject({ busy: false, field: "password" });
    const before = state.asked.length;
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(state.asked.length).toBeGreaterThan(before);
    expect(shown().form.error, "still said after a poll").not.toBe("");

    const second = host.handle({ type: "save-settings", change: { password: "short" } });
    await host.handle({ type: "route", route: { page: "overview" } });
    refused();
    await second;
    expect(shown().view).toMatchObject({ page: "overview" });
  });

  it("opens on the page the address named", async () => {
    const { start, host, shown } = setUp(null);
    await start({ page: "rooms" });
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    expect(shown()).toMatchObject({ gate: "open", user: { name: "admin", role: "Owner" }, view: { page: "rooms" } });
  });

  it("checks a form before sending it, and says which field it refused", async () => {
    const { start, host, shown, state } = setUp({ ...OWNER, mustChange: true });
    await start();
    expect(shown().gate).toBe("choose-password");
    const sent = () => state.asked.filter((at) => at.startsWith("POST"));
    await host.handle({ type: "choose-password", next: "short", again: "short" });
    expect(shown().form).toMatchObject({ field: "password", attempt: 1 });
    await host.handle({ type: "choose-password", next: "four random words", again: "four random wards" });
    expect(shown().form).toMatchObject({ field: "again", error: "The two passwords aren't the same.", attempt: 2 });
    expect(sent()).toEqual([]);
    await host.handle({ type: "choose-password", next: "four random words", again: "four random words" });
    expect(sent()).toEqual(["POST /api/password"]);
    expect(shown()).toMatchObject({ gate: "open", form: { busy: false, error: "" } });
  });

  it("explains a refusal, and says the same words again as news", async () => {
    const { start, host, shown, state } = setUp(null);
    await start();
    state.answers["POST /api/sign-in"] = () => json({ reason: "wrong-password" }, 401);
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    expect(shown()).toMatchObject({ gate: "sign-in", form: { busy: false, field: "password", attempt: 2 } });
    state.answers["POST /api/sign-in"] = () => json({ reason: "too-many-tries" }, 429, { "retry-after": "840" });
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    expect(shown().form.error).toContain("14 min");
  });

  it("sends a form once, however often the button is pressed", async () => {
    const { start, host, state } = setUp(null);
    await start();
    let answer!: (response: Response) => void;
    state.answers["POST /api/sign-in"] = () => new Promise((resolve) => (answer = resolve));
    const first = host.handle({ type: "sign-in", name: "admin", password: "x" });
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    state.user = OWNER;
    answer(json({ user: OWNER }));
    await first;
    expect(state.asked.filter((at) => at === "POST /api/sign-in")).toHaveLength(1);
  });

  it("forgets everything it knew when the session ends, and never posts a password", async () => {
    const { start, host, shown, patches, state } = setUp(null);
    await start();
    await host.handle({ type: "sign-in", name: "admin", password: "a typed password" });
    expect(shown().view).not.toBeNull();
    state.user = null;
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown()).toMatchObject({ gate: "sign-in", user: null, view: null });
    expect(JSON.stringify(patches)).not.toContain("a typed password");
  });

  it("stays signed in on the page when the server can't be told to sign out", async () => {
    const { start, host, shown, state } = setUp();
    await start();
    state.down = true;
    await host.handle({ type: "sign-out" });
    expect(shown()).toMatchObject({ gate: "open", offline: true });
    state.down = false;
    await host.handle({ type: "sign-out" });
    expect(shown().gate).toBe("sign-in");
  });

  it("asks who they are again when another owner changes their role", async () => {
    const { start, shown, state } = setUp();
    await start({ page: "overview" });
    expect(shown().view).toMatchObject({ activity: { rows: [{}] } });
    state.answers["GET /api/log"] = () => json({ reason: "not-allowed" }, 403);
    state.user = { ...OWNER, role: "moderator" };
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown()).toMatchObject({ offline: false, user: { role: "Moderator" }, view: { activity: null } });
  });
});

describe("who is signed in, when something else changes it", () => {
  it("brings nothing back when a page is opened while signing out", async () => {
    const { state: kept, keeper } = memory();
    const { start, host, shown, state } = setUp(OWNER, keeper);
    await start({ page: "rooms" });
    let signedOut!: (response: Response) => void;
    state.answers["POST /api/sign-out"] = () => new Promise((resolve) => (signedOut = resolve));
    const leaving = host.handle({ type: "sign-out" });
    const before = state.asked.length;
    await host.handle({ type: "route", route: { page: "people" } });
    expect(state.asked).toHaveLength(before);
    state.user = null;
    signedOut(new Response(null, { status: 204 }));
    await leaving;
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown()).toMatchObject({ gate: "sign-in", view: null });
    expect(kept.kept).toBeNull();
  });

  it("follows a new role even when the poll before it failed", async () => {
    const { start, shown, state } = setUp();
    await start({ page: "overview" });
    state.down = true;
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().offline).toBe(true);
    state.down = false;
    state.user = { ...OWNER, role: "moderator" };
    state.answers["GET /api/log"] = () => json({ reason: "not-allowed" }, 403);
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(shown()).toMatchObject({ offline: false, user: { role: "Moderator" }, view: { activity: null } });
  });

  it("takes the activity off the page at once for someone who is no longer an owner", async () => {
    const { start, shown, state } = setUp();
    await start({ page: "overview" });
    expect(shown().view).toMatchObject({ activity: { rows: [{}] } });
    state.user = { ...OWNER, role: "moderator" };
    state.answers["GET /api/rooms"] = () => new Promise(() => {});
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown()).toMatchObject({ user: { role: "Moderator" }, view: { page: "overview", activity: null } });
  });

  it("calls a server that keeps refusing a failure, not a question to ask for ever", async () => {
    const { start, shown, state } = setUp();
    state.answers["GET /api/rooms"] = () => json({ reason: "not-allowed" }, 403);
    await start();
    expect(shown().offline).toBe(true);
    expect(state.asked.filter((at) => at === "GET /api/rooms")).toHaveLength(2);
  });

  it("opens when the first password was chosen in another tab", async () => {
    const { start, host, shown, state } = setUp({ ...OWNER, mustChange: true });
    await start();
    state.user = OWNER;
    state.answers["POST /api/password"] = () => json({ reason: "bad-request" }, 400);
    await host.handle({ type: "choose-password", next: "four random words", again: "four random words" });
    await vi.advanceTimersByTimeAsync(0);
    expect(shown()).toMatchObject({ gate: "open", view: { page: "people" } });
    await host.handle({ type: "sign-out" });
    expect(shown()).toMatchObject({ gate: "sign-in", form: { busy: false, field: null, error: "" } });
  });

  it("does not carry a refused sign-in over to the first-password form", async () => {
    const { start, host, shown, state } = setUp(null);
    await start();
    state.answers["POST /api/sign-in"] = () => json({ reason: "wrong-password" }, 401);
    await host.handle({ type: "sign-in", name: "admin", password: "x" });
    expect(shown().form.error).not.toBe("");
    state.user = { ...OWNER, mustChange: true };
    await host.handle({ type: "visible", visible: true });
    expect(shown()).toMatchObject({ gate: "choose-password", form: { field: null, error: "" } });
  });

  it("drops what the last person saw when another tab signs in as someone else", async () => {
    const { start, shown, patches, state } = setUp();
    await start();
    state.user = { ...OWNER, name: "mara" };
    state.rooms = [];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(patches).toContainEqual({ user: null, view: null });
    expect(shown()).toMatchObject({ gate: "open", user: { name: "mara" }, view: { people: { rows: [] } } });
  });
});

describe("asking the server", () => {
  it("polls, and posts only what changed", async () => {
    const { start, patches, people, state } = setUp();
    await start();
    expect(people()).toEqual(["Mara", "Jonas", "Noor"]);
    const posted = patches.length;
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(patches).toHaveLength(posted);
    state.rooms = [room({ people: [person("p1", "Mara", "host")], seats: [] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(patches.slice(posted).map((patch) => Object.keys(patch))).toEqual([["view"]]);
    expect(people()).toEqual(["Mara"]);
  });

  it("asks nothing while the page is hidden, and at once when it is back", async () => {
    const { start, host, state } = setUp();
    await start();
    await host.handle({ type: "visible", visible: false });
    const before = state.asked.length;
    await vi.advanceTimersByTimeAsync(POLL_MS * 10);
    expect(state.asked).toHaveLength(before);
    await host.handle({ type: "visible", visible: true });
    expect(state.asked.length).toBeGreaterThan(before);
  });

  it("keeps the last answer while the server is down, asks less and less often, and recovers", async () => {
    const { start, shown, people, state } = setUp();
    await start();
    state.down = true;
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().offline).toBe(true);
    expect(people()).toHaveLength(3);
    const before = state.asked.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(state.asked.length - before).toBeLessThan(5);
    state.down = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(shown().offline).toBe(false);
  });

  it("drops an answer that comes after a newer question", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "rooms" });
    let late!: (response: Response) => void;
    state.answers["GET /api/rooms"] = () => new Promise((resolve) => (late = resolve));
    const first = host.handle({ type: "route", route: { page: "people" } });
    await vi.advanceTimersByTimeAsync(0);
    delete state.answers["GET /api/rooms"];
    await host.handle({ type: "route", route: { page: "people" } });
    late(json({ rooms: [] }));
    await first;
    expect(shown().view).toMatchObject({ people: { rows: [{}, {}, {}] } });
  });
});

describe("what is kept for the next visit", () => {
  const last: KeptAnswers = {
    user: { name: "admin", role: "owner" },
    rooms: [room({ people: [person("p1", "Last time", "host")], seats: [] })],
    overview: null,
    log: null,
  };

  it("is shown while the server is asked again, and then replaced", async () => {
    const { start, state, people } = setUp(OWNER, memory(last).keeper);
    let answer!: (response: Response) => void;
    state.answers["GET /api/rooms"] = () => new Promise((resolve) => (answer = resolve));
    const started = start();
    await vi.advanceTimersByTimeAsync(0);
    expect(people()).toEqual(["Last time"]);
    answer(json({ rooms: state.rooms }));
    await started;
    expect(people()).toEqual(["Mara", "Jonas", "Noor"]);
  });

  it("does not call a room closed for being newer than what was kept", async () => {
    const { start, state, shown } = setUp(OWNER, memory(last).keeper);
    let answer!: (response: Response) => void;
    state.answers["GET /api/rooms"] = () => new Promise((resolve) => (answer = resolve));
    const started = start({ page: "room", id: "r2" });
    await vi.advanceTimersByTimeAsync(0);
    expect(shown()).toMatchObject({ gate: "open", view: null });
    answer(json({ rooms: [room({ id: "r2", code: "NEW234" })] }));
    await started;
    expect(shown().view).toMatchObject({ title: "Mara's room (NEW234)" });
  });

  it("is never shown before the server says who is signed in, nor to anyone else", async () => {
    for (const user of [null, { ...OWNER, name: "mara" }, { ...OWNER, role: "moderator" } as AdminMe]) {
      const { state: kept, keeper } = memory(last);
      const { start, patches } = setUp(user, keeper);
      await start();
      expect(JSON.stringify(patches)).not.toContain("Last time");
      expect(kept.kept?.user.name).toBe(user?.name);
    }
  });

  it("is deleted on signing out", async () => {
    const { state: kept, keeper } = memory();
    const { start, host } = setUp(OWNER, keeper);
    await start();
    expect(kept.kept).not.toBeNull();
    await host.handle({ type: "sign-out" });
    expect(kept.kept).toBeNull();
  });
});

describe("the pages", () => {
  it("says how many seats are filled, and whether a room that is waiting needs more people", async () => {
    const { start, host, shown, state } = setUp();
    const seats = (filled: number) =>
      ["p1", "p2", "p3"].map((id, n) => ({ id: `s${n}`, ...(n < filled ? { holder: id } : {}) }));
    const host1 = [person("p1", "Mara", "host")];
    state.rooms = [
      room({ id: "a", state: "lobby", seats: seats(1), people: host1 }),
      room({ id: "b", state: "lobby", seats: seats(1), people: [...host1, person("p9", "Noor")] }),
      room({ id: "c", state: "lobby", seats: seats(3), people: host1 }),
      room({ id: "d", state: "playing", seats: seats(2), people: host1 }),
    ];
    await start({ page: "rooms" });
    const view = shown().view;
    expect(view?.page === "rooms" && view.rooms.rows.map(({ cells }) => [cells[3]!.text, cells[3]!.detail])).toEqual([
      ["1 of 3 seated", "Looking for 2 more"],
      ["1 of 3 seated", "Looking for 2 more, 1 watching"],
      ["3 of 3 seated", "Full"],
      ["2 of 3 seated", "0 watching"],
    ]);
    await host.handle({ type: "route", route: { page: "room", id: "a" } });
    expect(shown().view).toMatchObject({
      facts: expect.arrayContaining([{ label: "People", value: "1 of 3 seated. Looking for 2 more" }]),
    });
  });

  it("names the scenario in the panel's language, and one from a community pack as the host's game does", async () => {
    const { start, shown, state } = setUp();
    state.rooms = [
      room({ id: "a", scenarioId: "rhino", scenario: "Rhino" }),
      room({ id: "b", scenarioId: "pack-foe", scenario: "Pack Foe" }),
      room({ id: "c", scenarioId: "pack-foe" }),
      room({ id: "d", state: "lobby" }),
    ];
    await start({ page: "rooms" }, "es");
    const view = shown().view;
    const named = view?.page === "rooms" ? view.rooms.rows.map((row) => row.cells[1]!.text) : [];
    expect(named.slice(0, 3)).toEqual(["Rino", "Pack Foe", "pack-foe"]);
    expect(named[3]).not.toBe("Desconocido");
  });

  it("counts a guest with a seat as seated, though the room calls them a watcher too", async () => {
    const { start, host, shown, people } = setUp();
    await start();
    expect(shown().view).toMatchObject({
      filters: [{ label: "All 3" }, { label: "Seated 2" }, { label: "Watching 1" }],
    });
    await host.handle({ type: "find-people", query: "", filter: "watching" });
    expect(people()).toEqual(["Noor"]);
  });

  it("finds someone with the game's own search: a letter short, by room code, not by a near address", async () => {
    const { start, host, people } = setUp();
    await start();
    for (const [query, found] of [
      ["jnas", ["Jonas"]],
      ["abc234", ["Mara", "Jonas", "Noor"]],
      ["192.168.1.99", []],
    ] as const) {
      await host.handle({ type: "find-people", query, filter: "all" });
      expect(people(), query).toEqual(found);
    }
  });

  it("shows one room, and says so when it has closed", async () => {
    const { start, shown, state } = setUp();
    await start({ page: "room", id: "r1" });
    expect(shown().view).toMatchObject({
      title: "Mara's room (ABC234)",
      peopleNote: "2 seated, 1 watching",
      facts: expect.arrayContaining([{ label: "Open for", value: "1 h 12 min" }]),
    });
    state.rooms = [];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().view).toMatchObject({ page: "room", people: null });
  });

  it("only calls a scenario not chosen while the host can still choose it", async () => {
    const { start, shown, state } = setUp();
    const scenario = () => {
      const { view } = shown();
      return view?.page === "rooms" ? view.rooms.rows[0]!.cells[1]!.text : null;
    };
    await start({ page: "rooms" });
    expect(scenario()).toBe("Unknown");
    state.rooms = [room({ state: "lobby" })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(scenario()).toBe("Not chosen yet");
  });

  it("speaks Spanish to a Spanish browser", async () => {
    const { start, shown } = setUp();
    await start({ page: "overview" }, "es");
    expect(shown()).toMatchObject({ view: { title: "Resumen" } });
  });
});

describe("what can be done in a room", () => {
  const ask = (person: string, block: "room" | "server" = "room"): AdminCommand => ({
    type: "ask",
    question: { kind: "remove", room: "r1", person, block },
  });
  const at = (one: AdminPerson, address: string): AdminPerson => ({ ...one, address });

  it("removes someone once the dialog is answered, then shows the room without them", async () => {
    const { start, host, shown, state } = setUp();
    const mara = { ...person("p1", "Mara", "host"), organizer: true as const };
    state.rooms = [room({ people: [mara, at(person("p2", "Jonas"), "203.0.113.7")] })];
    await start({ page: "room", id: "r1" });
    await host.handle(ask("p2"));
    expect(shown().dialog).toMatchObject({
      title: "Remove Jonas?",
      body: "Jonas leaves the room and seat 2 opens for someone else.",
      blocks: { first: "room", room: { label: "Keep Jonas out of this room" } },
    });
    state.answers["POST /api/rooms/r1/people/remove"] = () => {
      state.rooms = [room({ people: [person("p1", "Mara", "host")], seats: [{ id: "s1", holder: "p1" }] })];
      return json({ closed: false });
    };
    await host.handle({ type: "confirm", block: "server" });
    expect(state.sent).toEqual([{ person: "p2", block: "server" }]);
    expect(shown()).toMatchObject({ dialog: null, form: { busy: false, error: "" } });
    expect(shown().view?.page === "room" && shown().view).toMatchObject({ people: { rows: [{ key: "r1:p1" }] } });
  });

  it("keeps the dialog and says why when they left first, and lets it go on another page", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "room", id: "r1" });
    await host.handle(ask("p2"));
    state.rooms = [room({ people: [person("p1", "Mara", "host")] })];
    state.answers["POST /api/rooms/r1/people/remove"] = () => json({ reason: "no-address" }, 409);
    await host.handle({ type: "confirm", block: "room" });
    expect(shown()).toMatchObject({
      dialog: { title: "Remove Jonas?" },
      form: { error: "They have just left, so there is no address to block." },
    });
    await host.handle({ type: "route", route: { page: "people" } });
    expect(shown()).toMatchObject({ dialog: null, form: { error: "" } });
    await host.handle(ask("p2"));
    expect(shown().dialog, "gone, but still holding a seat").toMatchObject({
      body: "Jonas isn't connected. Seat 2 opens for someone else.",
      blocks: null,
    });
    state.rooms = [room({ people: [person("p1", "Mara", "host")], seats: [] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await host.handle(ask("p2"));
    expect(shown().dialog, "nobody there to ask about").toBeNull();
    await host.handle({ type: "confirm", block: "room" });
    expect(state.sent).toHaveLength(1);
  });

  it("says when the room closes with them, or a table's game can't go on", async () => {
    const { start, host, shown, state } = setUp();
    const mara = { ...person("p1", "Mara", "host"), organizer: true as const };
    state.rooms = [room({ mode: "epic", people: [mara, person("p2", "Jonas", "host")] })];
    await start();
    await host.handle(ask("p1"));
    expect(shown().dialog).toMatchObject({ blocks: { first: null, room: null } });
    expect(shown().dialog!.body).toContain("closes for everyone");
    await host.handle(ask("p1", "server"));
    expect(shown().dialog).toMatchObject({ blocks: { first: "server" } });
    await host.handle(ask("p2"));
    expect(shown().dialog!.body).toContain("hosts one of this room's tables");
  });

  it("says the same about a host who dropped out", async () => {
    const { start, host, shown, state } = setUp();
    const seats = [
      { id: "s1", holder: "p1", holderName: "Mara", hosts: "room" as const },
      { id: "s2", holder: "p2", holderName: "Jonas", hosts: "table" as const },
    ];
    state.rooms = [room({ mode: "epic", seats, people: [person("p3", "Noor")] })];
    await start();
    await host.handle(ask("p3"));
    expect(shown().dialog, "the block could be their address too").toMatchObject({ blocks: { first: null } });
    state.rooms = [
      room({
        mode: "epic",
        seats: [],
        people: [at(person("p2", "Jonas", "host"), "203.0.113.7"), person("p3", "Noor")],
      }),
    ];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await host.handle(ask("p3"));
    expect(shown().dialog, "only a table's host is here").toMatchObject({ blocks: { first: null } });
    state.rooms = [room({ mode: "epic", seats, people: [person("p3", "Noor")] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await host.handle(ask("p1"));
    expect(shown().dialog!.body).toContain("closes for everyone");
    await host.handle(ask("p2"));
    expect(shown().dialog!.body).toContain("hosts one of this room's tables");
  });

  it("counts who else a block would keep out, here and on the whole server", async () => {
    const { start, host, shown, state } = setUp();
    const [mara, jonas, noor] = room().people as [AdminPerson, AdminPerson, AdminPerson];
    const elsewhere = room({ id: "r2", people: [at(person("q1", "Ida", "host"), "2001:db8:1:2::9")] });
    const people = [at(mara, "198.51.100.4"), at(jonas, "2001:db8:1:2::1"), at(noor, "203.0.113.7")];
    state.rooms = [room({ people }), elsewhere];
    await start();
    await host.handle(ask("p2"));
    expect(shown().dialog!.blocks).toMatchObject({
      room: { others: "" },
      server: {
        others:
          "This also keeps out 1 other person at the same address. Ida hosts a game, which stops until you unblock the address.",
      },
    });
    state.rooms = [room()];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().dialog!.blocks!.server.others).toContain("TRUST_PROXY");
    state.rooms = [room({ people: [mara, { id: "p2", name: "Jonas", role: "watcher" }] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().dialog!.blocks, "no address to block").toBeNull();
  });

  it("says when a block also stops the game of somebody who hosts", async () => {
    const { start, host, shown, state } = setUp();
    const mara = at({ ...person("p1", "Mara", "host"), organizer: true as const }, "198.51.100.4");
    const noor = at(person("p3", "Noor"), "203.0.113.7");
    state.rooms = [room({ people: [mara, at(person("p2", "Jonas"), "198.51.100.4"), noor] })];
    await start();
    await host.handle(ask("p2"));
    const words =
      "This also keeps out 1 other person at the same address. Mara hosts a game, which stops until you unblock the address.";
    expect(shown().dialog!.blocks).toMatchObject({ first: null, room: { others: words }, server: { others: words } });
  });

  it("says that a block also covers the account or recovery code the official service confirmed", async () => {
    const { start, host, shown, state } = setUp();
    const jonas = { ...at(person("p2", "Jonas"), "198.51.100.4"), via: "account" as const };
    state.rooms = [room({ people: [at(person("p1", "Mara", "host"), "203.0.113.7"), jonas, person("p3", "Noor")] })];
    state.blocks = [{ id: 1, address: "198.51.100.9", name: "Ida", via: "code", by: "admin", at: NOW }];
    await start({ page: "people" });
    await host.handle(ask("p2"));
    expect(shown().dialog!.blocks!.via).toContain("came in with an account");
    state.rooms = [room({ people: [at({ ...jonas, via: "code" }, "198.51.100.4"), person("p3", "Noor")] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().dialog!.blocks!.via).toContain("came in with a recovery code");
    state.rooms = [room({ people: [at(person("p2", "Jonas"), "198.51.100.4"), person("p3", "Noor")] })];
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(shown().dialog!.blocks!.via, "nothing was confirmed: only the address").toBe("");
  });

  it("shows what the official service confirmed beside the address, for a person and a block", async () => {
    const { start, shown, state } = setUp();
    const jonas = { ...at(person("p2", "Jonas"), "198.51.100.4"), via: "code" as const };
    state.rooms = [room({ people: [jonas, at(person("p3", "Noor"), "203.0.113.7")] })];
    state.blocks = [
      { id: 1, address: "198.51.100.9", name: "Ida", via: "account", by: "admin", at: NOW },
      { id: 2, address: "v6:2001:db8:1:2", name: "Kai", by: "admin", at: NOW },
    ];
    await start({ page: "people" });
    const view = shown().view as { people: TableView; blocked: TableView };
    const addresses = view.people.rows.slice(0, 2).map((row) => row.cells[5]);
    expect(addresses).toMatchObject([{ text: "198.51.100.4", detail: "Recovery code" }, { text: "203.0.113.7" }]);
    expect(addresses[1]).not.toHaveProperty("detail");
    expect(view.blocked.rows.map((row) => row.cells[0]!.detail)).toEqual([
      "198.51.100.9, Account",
      "2001:db8:1:2::/64",
    ]);
  });

  it("puts a refusal for lack of the official service on the field that asked", async () => {
    const { start, host, shown, state } = setUp();
    state.answers["GET /api/settings"] = () =>
      json({
        name: "Attic",
        reach: null,
        address: "",
        password: "open sesame",
        join: "name",
        canConfirm: false,
        locked: {},
        homeAddresses: [],
        inContainer: false,
      });
    state.answers["PATCH /api/settings"] = () => json({ reason: "no-service" }, 409);
    await start({ page: "settings" });
    await host.handle({ type: "save-settings", change: { join: "account" } });
    expect(shown().form).toMatchObject({ field: "join", error: expect.stringContaining("OFFICIAL_SERVICE_URL") });
  });

  it("takes out several chat lines asked for at once", async () => {
    const { start, host, state } = setUp();
    await start({ page: "room", id: "r1" });
    state.answers["POST /api/rooms/r1/chat/remove"] = () => new Response(null, { status: 204 });
    const line = (at: number) => ({ type: "remove-line", room: "r1", line: { from: "p1", at, text: "Hi" } }) as const;
    await Promise.all([host.handle(line(1)), host.handle(line(2))]);
    expect(state.sent).toEqual([1, 2].map((at) => ({ from: "p1", at, text: "Hi" })));
  });

  it("unblocks several people pressed one after the other, also while something else is on its way", async () => {
    const { start, host, state } = setUp();
    await start({ page: "room", id: "r1" });
    const gone = () => new Response(null, { status: 204 });
    state.answers["POST /api/rooms/r1/chat/remove"] = gone;
    for (const id of [1, 2]) state.answers[`DELETE /api/blocks/${id}`] = gone;
    await Promise.all([
      host.handle({ type: "remove-line", room: "r1", line: { from: "p1", at: 1, text: "Hi" } }),
      host.handle({ type: "unblock", id: 1 }),
      host.handle({ type: "unblock", id: 2 }),
    ]);
    const asked = state.asked.filter((at) => !at.startsWith("GET"));
    expect(asked).toEqual(["POST /api/rooms/r1/chat/remove", "DELETE /api/blocks/1", "DELETE /api/blocks/2"]);
  });

  it("still says that one of several failed when the next one works", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "people" });
    state.answers["DELETE /api/blocks/1"] = () => json({}, 500);
    state.answers["DELETE /api/blocks/2"] = () => new Response(null, { status: 204 });
    await Promise.all([host.handle({ type: "unblock", id: 1 }), host.handle({ type: "unblock", id: 2 })]);
    const { error } = shown().form;
    expect(error).not.toBe("");
    await host.handle({ type: "unblock", id: 2 });
    expect(shown().form.error, "a new press starts afresh").toBe("");
  });

  it.each([
    ["another page", { type: "route", route: { page: "rooms" } }],
    ["signing out", { type: "sign-out" }],
  ] as const)("doesn't bring that error back after %s", async (_, leave) => {
    const { start, host, shown, state } = setUp();
    await start({ page: "people" });
    let answer = (_: Response): void => {};
    state.answers["DELETE /api/blocks/1"] = () => json({}, 500);
    state.answers["DELETE /api/blocks/2"] = () => new Promise((resolve) => (answer = resolve));
    const first = host.handle({ type: "unblock", id: 1 });
    const second = host.handle({ type: "unblock", id: 2 });
    await first;
    await vi.advanceTimersByTimeAsync(0);
    expect(shown().form).toMatchObject({ busy: true, error: expect.stringMatching(/./) });
    const left = host.handle(leave);
    await vi.advanceTimersByTimeAsync(0);
    answer(new Response(null, { status: 204 }));
    await Promise.all([second, left]);
    expect(shown().form).toMatchObject({ busy: false, error: "" });
  });

  it("asks again for a row that failed, also while the page is still being asked anew", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "people" });
    state.answers["DELETE /api/blocks/1"] = () => json({}, 500);
    let rooms = (_: Response): void => {};
    state.answers["GET /api/rooms"] = () => new Promise((resolve) => (rooms = resolve));
    const first = host.handle({ type: "unblock", id: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(shown().form).toMatchObject({ busy: false, error: expect.stringMatching(/./) });
    state.answers["DELETE /api/blocks/1"] = () => new Response(null, { status: 204 });
    const second = host.handle({ type: "unblock", id: 1 });
    rooms(json({ rooms: state.rooms }));
    delete state.answers["GET /api/rooms"];
    await Promise.all([first, second]);
    expect(state.asked.filter((at) => at.startsWith("DELETE"))).toHaveLength(2);
    expect(shown().form.error).toBe("");
  });

  it("never sends what one admin queued in the name of the next", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "people" });
    let answer = (_: Response): void => {};
    state.answers["DELETE /api/blocks/1"] = () => new Promise((resolve) => (answer = resolve));
    const presses = [1, 2].map((id) => host.handle({ type: "unblock", id }));
    await vi.advanceTimersByTimeAsync(0);
    await host.handle({ type: "sign-out" });
    let rooms = (_: Response): void => {};
    state.answers["GET /api/rooms"] = () => new Promise((resolve) => (rooms = resolve));
    answer(new Response(null, { status: 204 }));
    await vi.advanceTimersByTimeAsync(0);
    delete state.answers["GET /api/rooms"];
    const signedIn = host.handle({ type: "sign-in", name: "quin", password: "four random words" });
    rooms(json({ rooms: state.rooms }));
    await Promise.all([...presses, signedIn]);
    expect(shown().gate).toBe("open");
    expect(state.asked.filter((at) => at.startsWith("DELETE /api/blocks"))).toEqual(["DELETE /api/blocks/1"]);
  });

  it("asks once for a row pressed twice", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "people" });
    let left = 1;
    state.answers["DELETE /api/blocks/1"] = () =>
      left-- > 0 ? new Response(null, { status: 204 }) : json({ reason: "not-found" }, 404);
    await Promise.all([host.handle({ type: "unblock", id: 1 }), host.handle({ type: "unblock", id: 1 })]);
    expect(state.asked.filter((at) => at.startsWith("DELETE"))).toHaveLength(1);
    expect(shown().form.error).toBe("");
  });

  it("closes a room", async () => {
    const { start, host, shown, state } = setUp();
    await start({ page: "room", id: "r1" });
    await host.handle({ type: "ask", question: { kind: "close", room: "r1" } });
    expect(shown().dialog).toMatchObject({ title: "Close Mara's room (ABC234)?", blocks: null });
    state.answers["DELETE /api/rooms/r1"] = () => {
      state.rooms = [];
      state.answers["GET /api/rooms/r1/chat"] = () => json({ reason: "not-found" }, 404);
      return new Response(null, { status: 204 });
    };
    await host.handle({ type: "confirm", block: null });
    expect(shown()).toMatchObject({ dialog: null, offline: false, view: { people: null, chat: null } });
  });

  describe("a room's name and password", () => {
    const patch = (state: ReturnType<typeof setUp>["state"], status = 204) => {
      state.answers["PATCH /api/rooms/r1"] = () =>
        status === 204
          ? new Response(null, { status })
          : json({ reason: status === 409 ? "no-code" : "not-found" }, status);
    };

    it("names the room, and shows the name before the code and a lock for a locked room", async () => {
      const { start, host, shown, state } = setUp();
      patch(state);
      await start({ page: "room", id: "r1" });
      // Nobody named it, so it carries its host's name, as every viewer works it out.
      expect(shown().view).toMatchObject({ title: "Mara's room (ABC234)", access: { name: "", locked: false } });
      state.rooms = [room({ name: "Friday", locked: true })];
      await host.handle({ type: "change-room", room: "r1", change: { name: "  Friday  " } });
      expect(state.sent).toEqual([{ name: "Friday" }]);
      expect(shown().form).toMatchObject({ error: "", done: "Name saved." });
      expect(shown().view).toMatchObject({ title: "Friday (ABC234)", access: { name: "Friday", locked: true } });
      await host.handle({ type: "route", route: { page: "rooms" } });
      const cell = (shown().view as { rooms: TableView }).rooms.rows[0]!.cells[0]!;
      expect(cell).toMatchObject({ text: "Friday", detail: "ABC234 \u00b7 \u{1F512} Password" });
    });

    it("sets, changes and removes the password, in words of the panel's language", async () => {
      const { start, host, shown, state } = setUp();
      patch(state);
      await start({ page: "room", id: "r1" }, "es");
      await host.handle({ type: "change-room", room: "r1", change: { password: "pass word" } });
      await host.handle({ type: "change-room", room: "r1", change: { password: null } });
      expect(state.sent).toEqual([{ password: "pass word" }, { password: null }]);
      expect(shown().form.done).toBe("Contraseña quitada.");
    });

    it("refuses an empty or too long password and a too long name without asking the server", async () => {
      const { start, host, shown, state } = setUp();
      await start({ page: "room", id: "r1" });
      await host.handle({ type: "change-room", room: "r1", change: { password: "" } });
      const blank = "Type a password with at least one visible character.";
      expect(shown().form).toMatchObject({ field: "roomPassword", error: blank });
      await host.handle({ type: "change-room", room: "r1", change: { password: "   " } });
      expect(shown().form).toMatchObject({ field: "roomPassword", error: blank });
      await host.handle({ type: "change-room", room: "r1", change: { password: "\ud800" } });
      expect(shown().form).toMatchObject({
        field: "roomPassword",
        error: "That password has characters that can't be used. Try another.",
      });
      await host.handle({ type: "change-room", room: "r1", change: { password: "x".repeat(65) } });
      expect(shown().form).toMatchObject({ field: "roomPassword", error: "Use at most 64 characters." });
      await host.handle({ type: "change-room", room: "r1", change: { name: "n".repeat(41) } });
      expect(shown().form).toMatchObject({ field: "roomName", error: "Use at most 40 characters." });
      expect(state.asked.filter((at) => at.startsWith("PATCH"))).toEqual([]);
    });

    it("says why the server refused: no code, a closed room, or a session that ended", async () => {
      const { start, host, shown, state } = setUp();
      await start({ page: "room", id: "r1" });
      patch(state, 409);
      await host.handle({ type: "change-room", room: "r1", change: { name: "A" } });
      expect(shown().form.error).toBe("Only a room with a code can have a name or a password.");
      patch(state, 404);
      await host.handle({ type: "change-room", room: "r1", change: { name: "A" } });
      expect(shown().form.error).toBe("That is gone already.");
      state.answers["PATCH /api/rooms/r1"] = () => json({ reason: "signed-out" }, 401);
      await host.handle({ type: "change-room", room: "r1", change: { name: "A" } });
      expect(shown().gate).toBe("sign-in");
    });
  });

  describe("the rooms page", () => {
    const SETTINGS = {
      name: "Attic",
      reach: null,
      address: "",
      password: "open sesame",
      join: "name",
      canConfirm: false,
      locked: {},
      liveList: true,
      proxy: false,
      roomsNeedPassword: false,
      welcome: "",
      modRule: "any",
      chosenMods: [],
      roomLimits: {
        maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
        roomsPerIpPerDay: { value: 50, default: 50, min: 1, max: 10_000 },
        roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
      },
      origins: null,
      port: 8787,
      checkUpdates: true,
      version: "1.9.0",
      isRelease: true,
      homeAddresses: [],
      inContainer: false,
    };
    const rows = (view: unknown) => (view as { rooms: TableView }).rooms.rows;

    it("names a room after its host, and says who can find it and what joining takes", async () => {
      const { start, shown, state } = setUp();
      const { code: _code, ...watchRoom } = room({ id: "r4", listed: false, people: [] });
      state.rooms = [
        room({ listed: true, locked: true }),
        room({ id: "r2", code: "XYZ789", listed: false, locked: true, name: "Friday", people: [] }),
        room({ id: "r3", code: "QRS456", listed: false, people: [{ id: "p9", role: "host" }] }),
        watchRoom,
      ];
      await start({ page: "rooms" }, "es");
      const cells = rows(shown().view).map(({ cells }) => [cells[0], cells[6]!.text]);
      expect(cells).toMatchObject([
        [{ text: "Sala de Mara", detail: "ABC234 \u00b7 \u{1F512} Contraseña" }, "Visible en En vivo, con contraseña"],
        [{ text: "Friday" }, "Código y contraseña"],
        [{ text: "QRS456", mono: true }, "Solo con código"],
        [{ text: "Sala para mirar" }, "Solo con código"],
      ]);
    });

    it("gives an owner the rule for new rooms and saves it alone", async () => {
      const { start, host, shown, state } = setUp();
      let held = SETTINGS;
      state.answers["GET /api/settings"] = () => json(held);
      state.answers["PATCH /api/settings"] = () => json((held = { ...SETTINGS, roomsNeedPassword: true }));
      await start({ page: "rooms" });
      expect(shown().view).toMatchObject({
        rules: { heading: "Rules for new rooms", note: "Rooms already open keep theirs", on: false },
      });
      await host.handle({ type: "save-settings", change: { roomsNeedPassword: true } });
      expect(state.sent).toEqual([{ roomsNeedPassword: true }]);
      expect(shown().form).toMatchObject({ field: "roomRules", done: "Rules saved.", error: "" });
      expect(shown().view).toMatchObject({ rules: { on: true } });
    });

    describe("the numbers in the rules", () => {
      const withLimits = (limits: Record<string, number>, locked: Record<string, string> = {}) => ({
        ...SETTINGS,
        locked,
        roomLimits: Object.fromEntries(
          Object.entries(SETTINGS.roomLimits).map(([key, was]) => [key, { ...was, value: limits[key] ?? was.value }]),
        ),
      });

      it("shows each with its value, its default and range, and what locks it", async () => {
        const { start, shown, state } = setUp();
        state.answers["GET /api/settings"] = () =>
          json(withLimits({ roomsPerIpPerDay: 80 }, { roomsPerIpPerDay: "ROOMS_PER_IP_PER_DAY" }));
        await start({ page: "rooms" }, "es");
        const { rules } = shown().view as unknown as { rules: { limits: unknown[] } };
        expect(rules.limits).toMatchObject([
          {
            key: "maxRoomParticipants",
            label: "Personas en una sala",
            value: "25",
            detail:
              "Por defecto 25, de 2 a 100. Una sala ya abierta conserva su número hasta que se reinicia el servidor.",
            locked: "",
          },
          {
            key: "roomsPerIpPerDay",
            value: "80",
            detail: expect.stringContaining("de 1 a 10.000"),
            locked: expect.stringContaining("ROOMS_PER_IP_PER_DAY"),
          },
          { key: "roomLookupsPerIpPerHour", value: "60", locked: "" },
        ]);
      });

      it("saves the switch and the numbers in one request, only what changed", async () => {
        const { start, host, shown, state } = setUp();
        let held: unknown = SETTINGS;
        state.answers["GET /api/settings"] = () => json(held);
        state.answers["PATCH /api/settings"] = () =>
          json(
            (held = {
              ...withLimits({ maxRoomParticipants: 30, roomLookupsPerIpPerHour: 90 }),
              roomsNeedPassword: true,
            }),
          );
        await start({ page: "rooms" });
        await host.handle({
          type: "save-room-rules",
          rules: {
            roomsNeedPassword: true,
            limits: { maxRoomParticipants: " 30 ", roomsPerIpPerDay: "50", roomLookupsPerIpPerHour: "90" },
          },
        });
        expect(state.sent).toEqual([{ roomsNeedPassword: true, maxRoomParticipants: 30, roomLookupsPerIpPerHour: 90 }]);
        expect(shown().form).toMatchObject({ field: "roomRules", done: "Rules saved.", error: "" });
        expect(shown().view).toMatchObject({
          rules: { on: true, limits: [{ value: "30" }, { value: "50" }, { value: "90" }] },
        });
      });

      it("refuses a number out of range or not whole before sending, naming its field", async () => {
        const { start, host, shown, state } = setUp();
        state.answers["GET /api/settings"] = () => json(SETTINGS);
        await start({ page: "rooms" });
        await host.handle({
          type: "save-room-rules",
          rules: { roomsNeedPassword: false, limits: { maxRoomParticipants: "101" } },
        });
        expect(shown().form).toMatchObject({
          field: "maxRoomParticipants",
          error: "Use a whole number from 2 to 100.",
        });
        await host.handle({
          type: "save-room-rules",
          rules: { roomsNeedPassword: false, limits: { roomsPerIpPerDay: "1.5" } },
        });
        expect(shown().form).toMatchObject({
          field: "roomsPerIpPerDay",
          error: "Use a whole number from 1 to 10,000.",
        });
        expect(state.sent).toEqual([]);
      });

      it("puts the server's refusal under the number it was about, and never sends a locked one", async () => {
        const { start, host, shown, state } = setUp();
        let held: unknown = withLimits({}, { roomsPerIpPerDay: "ROOMS_PER_IP_PER_DAY" });
        state.answers["GET /api/settings"] = () => json(held);
        state.answers["PATCH /api/settings"] = () => json({ reason: "lookups-per-hour-range" }, 400);
        await start({ page: "rooms" });
        await host.handle({
          type: "save-room-rules",
          rules: { roomsNeedPassword: false, limits: { roomsPerIpPerDay: "5", roomLookupsPerIpPerHour: "70" } },
        });
        expect(state.sent).toEqual([{ roomLookupsPerIpPerHour: 70 }]);
        expect(shown().form).toMatchObject({
          field: "roomLookupsPerIpPerHour",
          error: "Use a whole number from 1 to 100,000.",
        });
      });
    });

    it("shows a moderator no rules, and still lists the rooms where the settings can't be had", async () => {
      const moderator = setUp({ ...OWNER, role: "moderator" });
      moderator.state.answers["GET /api/settings"] = () => json({ reason: "owners-only" }, 403);
      await moderator.start({ page: "rooms" });
      expect(moderator.shown().view).toMatchObject({ page: "rooms", rules: null });
      const owner = setUp();
      await owner.start({ page: "rooms" });
      expect(owner.shown().view).toMatchObject({ page: "rooms", rules: null });
      expect(rows(owner.shown().view)).toHaveLength(1);
    });
  });

  it("shows the chat, with a way to take out each line that is still there", async () => {
    const { state: kept, keeper } = memory();
    const { start, host, shown, state } = setUp(OWNER, keeper);
    const said = { from: "p2", name: "Jonas", text: "hi", at: NOW };
    state.chat = [said, said, { ...said, text: "", at: NOW + 1, removedBy: "quin" }];
    await start({ page: "room", id: "r1" });
    const chat = () => (shown().view?.page === "room" ? shown().view : null) as { chat: ChatLineView[] } | null;
    expect(chat()!.chat).toMatchObject([
      { text: "hi", remove: "Remove this line from Jonas", line: { from: "p2", at: NOW, text: "hi" } },
      { text: "hi" },
      { text: "Removed by quin", line: null },
    ]);
    expect(new Set(chat()!.chat.map(({ key }) => key)).size).toBe(3);
    expect(JSON.stringify(kept.kept)).not.toContain('"hi"');
    const line = { from: "p2", at: NOW, text: "hi" };
    await host.handle({ type: "remove-line", room: "r1", line });
    expect(state.sent).toEqual([line]);
    expect(shown().form.error, "the server has no such line").toBe("That is gone already.");
  });

  it("lists who is blocked, and lets them back in", async () => {
    const { start, host, shown, state } = setUp();
    const block = { id: 4, address: "v6:2001:db8:1:2", name: "Sam", by: "quin", at: NOW };
    state.blocks = [block, { ...block, id: 3, address: "203.0.113.7", room: { id: "r1", code: "ABC234" } }];
    await start();
    const blocked = () => (shown().view?.page === "people" ? shown().view : null) as { blocked: TableView } | null;
    expect(blocked()!.blocked.rows.map(({ cells }) => [cells[0]!.detail, cells[1]!.text])).toEqual([
      ["2001:db8:1:2::/64", "The whole server"],
      ["203.0.113.7", "Room ABC234"],
    ]);
    state.answers["DELETE /api/blocks/4"] = () => {
      state.blocks = state.blocks.slice(1);
      return new Response(null, { status: 204 });
    };
    await host.handle({ type: "unblock", id: 4 });
    expect(blocked()!.blocked.rows.map(({ key }) => key)).toEqual(["3"]);
  });
});
