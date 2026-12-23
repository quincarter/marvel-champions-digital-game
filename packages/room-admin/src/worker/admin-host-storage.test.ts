/** The content page's backups, run in the host against a stand-in for the admin port (#1454). */
import type { AdminBackups, AdminMe, AdminStorage } from "../api/admin-api.types.js";
import {
  type AdminCommand,
  type AdminSnapshot,
  type ContentView,
  FIRST_SNAPSHOT,
  ROOM_LIMIT_KEYS,
} from "../protocol/admin-protocol.js";
import { AdminHost, REREAD_MS } from "./admin-host.js";

const NOW = new Date(2027, 0, 15, 12).getTime();
const OWNER: AdminMe = {
  name: "ana",
  role: "owner",
  disabled: false,
  mustChange: false,
  toSetUp: false,
  createdAt: NOW,
};
const room = (id: string, code: string, name?: string): AdminStorage["rooms"][number] => ({
  id,
  code,
  ...(name ? { name } : {}),
  locked: false,
  createdAt: NOW - 9e6,
  lastHostAt: NOW - 3.6e6,
  listed: false,
  state: "lobby",
  seats: [],
  people: [],
  size: 1_400_000,
});
const BACKUPS: AdminBackups = {
  daily: false,
  keep: 7,
  minKeep: 1,
  maxKeep: 30,
  dailyAt: new Date(2027, 0, 16, 9).getTime(),
  backups: [{ id: "20270115T090000000Z", at: NOW - 1.08e7, size: 3_100_000 }],
};
const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { date: new Date(NOW).toUTCString() },
  });

/** As much of the settings as the Content and Rooms pages draw. */
const LIMIT = { value: 8, default: 8, min: 1, max: 99 };
const SETTINGS = {
  welcome: "",
  modRule: "any",
  chosenMods: [],
  roomsNeedPassword: false,
  locked: {},
  roomLimits: Object.fromEntries(ROOM_LIMIT_KEYS.map((key) => [key, LIMIT])),
};

function setUp(me: AdminMe = OWNER) {
  const state = {
    now: NOW,
    me,
    storage: { rooms: [room("r1", "ABCDEF", "Friday"), room("r2", "GHJKLM")], backups: BACKUPS } as AdminStorage,
    asked: [] as string[],
    sent: [] as unknown[],
    answers: {} as Record<string, (init: RequestInit) => Response | Promise<Response>>,
  };
  const fetch = async (path: string, init: RequestInit): Promise<Response> => {
    const at = `${init.method} ${path}`;
    state.asked.push(at);
    if (typeof init.body === "string") state.sent.push(JSON.parse(init.body));
    const own = state.answers[at];
    if (own) return own(init);
    if (at === "GET /api/server") return json({ name: "Game night" });
    if (at === "GET /api/me") return json({ user: state.me });
    if (at === "GET /api/settings") return json(SETTINGS);
    if (at === "GET /api/storage") return json(state.storage);
    if (at === "POST /api/backups") return json(BACKUPS.backups[0], 201);
    if (at === "PATCH /api/backups") return json({ ...BACKUPS, ...JSON.parse(String(init.body)) });
    if (at === "PUT /api/restore") return json({ id: "abc", at: NOW - 1.08e7, rooms: 3, elsewhere: false });
    if (path === "/api/restore/abc") return json(null, 204);
    if (at === "GET /api/rooms") return json({ rooms: [] });
    return json({ reason: "not-found" }, 404);
  };
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const host = new AdminHost({
    fetch,
    now: () => state.now,
    post: ({ patch }) => (shown = { ...shown, ...structuredClone(patch) }),
  });
  onTestFinished(() => host.dispose());
  const run = (command: AdminCommand) => host.handle(command);
  return {
    state,
    run,
    shown: () => shown,
    view: () => (shown.view as ContentView).storage!,
    start: () => run({ type: "start", language: "en", route: { page: "content" }, visible: true }),
    pick: () => run({ type: "restore-file", file: new Blob(["a backup"]) }),
    yes: () => run({ type: "confirm", block: null }),
  };
}

beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => void vi.useRealTimers());

it("shows the rooms with their sizes and the backups, to an owner", async () => {
  const { start, view, state } = setUp();
  await start();
  expect(state.asked).toEqual(["GET /api/server", "GET /api/me", "GET /api/settings", "GET /api/storage"]);
  expect(view().total).toBe("2.8 MB");
  expect(view().rooms.rows[0]!.cells.map(({ text }) => text)).toEqual(["Friday", "Today, 11:00 AM", "1.4 MB", ""]);
  expect(view().backups!.table.rows[0]!.cells[0]!.text).toBe("Today, 9:00 AM");
  expect(view().backups!.daily).toMatchObject({
    on: false,
    detail: "Off. Backups are made only when you ask for one.",
  });

  const moderator = setUp({ ...OWNER, role: "moderator" });
  await moderator.start();
  expect(moderator.state.asked).not.toContain("GET /api/storage");
  expect(moderator.shown().view).toBeNull();
});

it("says a room with people in it is used now, when the next backup is, and that the last one failed", async () => {
  const { start, view, state } = setUp();
  state.storage = {
    rooms: [{ ...room("r1", "ABCDEF"), people: [{ id: "p1", role: "host", name: "Ana" }] }],
    backups: { ...BACKUPS, daily: true, failed: { at: NOW - 1.08e7, reason: "no-space" } },
  };
  await start();
  expect(view().rooms.rows[0]!.cells[1]!.text).toBe("Now");
  expect(view().backups!.daily.detail).toBe("At 9:00 AM, when a room is open. The last 7 are kept.");
  expect(view().backups!.failed).toBe(
    "The daily backup failed (Today, 9:00 AM). The server's disk is almost full. Make room on it, or keep fewer backups, and try again.",
  );
});

it("backs up, one at a time, and says what stopped it", async () => {
  const { start, run, shown, state } = setUp();
  await start();
  const first = run({ type: "back-up" });
  expect(shown().storing).toBe("back-up");
  await run({ type: "back-up" });
  await first;
  expect(state.asked.filter((at) => at === "POST /api/backups")).toHaveLength(1);
  expect(shown()).toMatchObject({ storing: null, stored: { done: "The rooms are backed up.", error: "" } });
  state.answers["POST /api/backups"] = () => json({ reason: "no-rooms" }, 409);
  await run({ type: "back-up" });
  expect(shown().stored).toEqual({ done: "", error: "No room is open, so there is nothing to back up." });
  await run({ type: "route", route: { page: "rooms" } });
  expect(shown().stored).toBeNull();
});

it("saves the switch and the number to keep, which is checked first", async () => {
  const { start, run, shown, state } = setUp();
  await start();
  await run({ type: "daily-backup", on: true });
  expect(shown().form).toMatchObject({ field: "dailyBackup", error: "" });
  for (const keep of ["0", "31", "x", ""]) {
    await run({ type: "keep-backups", keep });
    expect(shown().form).toMatchObject({ field: "keepBackups", error: "Use a whole number from 1 to 30." });
  }
  await run({ type: "keep-backups", keep: " 14 " });
  expect(shown().form).toMatchObject({ field: "keepBackups", error: "" });
  expect(state.sent).toEqual([{ daily: true }, { keep: 14 }]);
});

it("restores only after a yes to exactly the rooms it names", async () => {
  const { start, run, view, pick, yes, shown, state } = setUp();
  await start();
  await pick();
  expect(shown().dialog).toMatchObject({ title: "Replace every room?", button: "Replace every room" });
  expect(shown().dialog!.body).toBe(
    "The backup (Today, 9:00 AM) holds 3 rooms. All 2 rooms now on this server are erased for good, with their games " +
      "and chat: Friday (ABCDEF) and GHJKLM. Everyone connected is cut off, and comes back only to a room that is in the backup. " +
      "A game that its host still has open goes on from where the host is.",
  );
  expect(state.asked).not.toContain("POST /api/restore/abc");

  // A room opens meanwhile: the question stays as it was read, and the yes is about those rooms only. The server then
  // refuses, and it is asked again with the new one named.
  state.answers["POST /api/restore/abc"] = () => json({ reason: "rooms-changed" }, 409);
  state.storage = { ...state.storage, rooms: [...state.storage.rooms, room("r3", "NPQRST")] };
  await run({ type: "visible", visible: true });
  expect(view().rooms.rows).toHaveLength(3);
  expect(shown().dialog!.body).not.toContain("NPQRST");
  await yes();
  expect(shown().form.error).toContain("Another room has opened");
  expect(shown().dialog!.body).toContain("NPQRST");
  delete state.answers["POST /api/restore/abc"];
  // The second click of a double click is no yes to the new list.
  await yes();
  expect(state.sent).toHaveLength(1);
  state.now += REREAD_MS;
  await yes();
  expect(state.sent).toEqual([{ rooms: ["r1", "r2"] }, { rooms: ["r3", "r1", "r2"] }]);
  expect(shown().dialog).toBeNull();
  expect(shown().stored).toEqual({ done: "The rooms are back as they were (Today, 9:00 AM).", error: "" });
  expect(state.asked).not.toContain("DELETE /api/restore/abc");
});

it("lets the server forget the file after a no, or on leaving the page", async () => {
  const { start, pick, run, shown, state } = setUp();
  await start();
  await pick();
  await run({ type: "ask", question: null });
  expect(shown().dialog).toBeNull();
  await pick();
  await run({ type: "route", route: { page: "rooms" } });
  expect(shown().dialog).toBeNull();
  expect(state.asked.filter((at) => at === "DELETE /api/restore/abc")).toHaveLength(2);
  expect(state.asked).not.toContain("POST /api/restore/abc");
});

it("says what is wrong with a file, and asks nothing", async () => {
  const { start, pick, shown, state } = setUp();
  await start();
  const said = async (reason: string) => {
    state.answers["PUT /api/restore"] = () => json({ reason }, 400);
    await pick();
    expect(shown().dialog).toBeNull();
    return shown().stored!.error;
  };
  expect(await said("not-a-backup")).toBe("That file is not a backup of a room server.");
  expect(await said("newer-backup")).toContain("from a newer version");
  expect(await said("toString")).toContain("Something went wrong");
  state.answers["PUT /api/restore"] = () => Promise.reject(new TypeError("cut off"));
  await pick();
  expect(shown().stored!.error).toBe("The file did not reach the server. Try again.");
});

it("ends an upload when the page is left, and asks nothing on the next one", async () => {
  const { start, pick, run, shown, state } = setUp();
  await start();
  state.answers["PUT /api/restore"] = ({ signal }) =>
    new Promise((_, stop) => signal!.addEventListener("abort", () => stop(new Error("ended"))));
  const picked = pick();
  await vi.waitFor(() => expect(state.asked).toContain("PUT /api/restore"));
  await run({ type: "route", route: { page: "rooms" } });
  await picked;
  expect(shown()).toMatchObject({ storing: null, stored: null, dialog: null });
  expect(shown().form.error).toBe("");
});

it("closes the question for someone who is no longer an owner", async () => {
  const { start, pick, run, shown, state } = setUp();
  await start();
  await pick();
  state.me = { ...OWNER, role: "moderator" };
  await run({ type: "visible", visible: true });
  expect(shown()).toMatchObject({ dialog: null, view: null });
});

it("shows what was saved as soon as it says so, without waiting for the next answer", async () => {
  const { start, run, shown, view, state } = setUp();
  await start();
  state.answers["GET /api/storage"] = () => Promise.reject(new TypeError("slow"));
  await run({ type: "daily-backup", on: true });
  expect(shown().form).toMatchObject({ field: "dailyBackup", error: "" });
  expect(view().backups!.daily.on).toBe(true);
  await run({ type: "keep-backups", keep: "14" });
  expect(view().backups!.keep.value).toBe("14");
});

it("lists a damaged room, names it before a restore, and keeps it off the other pages", async () => {
  const { start, run, pick, yes, view, shown, state } = setUp();
  state.storage = { ...state.storage, rooms: [room("r1", "ABCDEF"), { ...room("r9", ""), unreadable: true }] };
  await start();
  expect(view().rooms.rows[1]!.cells.map(({ text }) => text)).toEqual(["Damaged room", "", "1.4 MB", ""]);
  await pick();
  expect(shown().dialog!.body).toContain("ABCDEF and a damaged room");
  await yes();
  expect(state.sent).toEqual([{ rooms: ["r1", "r9"] }]);
  state.answers["GET /api/rooms"] = () => Promise.reject(new TypeError("slow"));
  await run({ type: "route", route: { page: "rooms" } });
  expect(JSON.stringify(shown().view)).not.toContain("r9");
});

it("shows the rooms when the server can't make backups", async () => {
  const { start, view, state } = setUp();
  state.storage = { ...state.storage, backups: null };
  await start();
  expect(view().rooms.rows).toHaveLength(2);
  expect(view().backups).toBeNull();
});

it("keeps the question up while a restore is on its way, as it can't be called back", async () => {
  const { start, run, pick, yes, shown, state } = setUp();
  await start();
  await pick();
  let answer = (_: Response): void => {};
  state.answers["POST /api/restore/abc"] = () => new Promise((done) => (answer = done));
  const said = yes();
  await vi.waitFor(() => expect(state.asked).toContain("POST /api/restore/abc"));
  await run({ type: "ask", question: null });
  expect(shown().dialog).not.toBeNull();
  expect(state.asked).not.toContain("DELETE /api/restore/abc");
  answer(json(null, 204));
  await said;
  expect(shown()).toMatchObject({
    dialog: null,
    stored: { done: "The rooms are back as they were (Today, 9:00 AM)." },
  });
});

it("never takes the place of another question, nor a yes meant for that one", async () => {
  const { start, run, pick, shown, state } = setUp();
  await start();
  await run({ type: "ask", question: { kind: "own-password" } });
  const about = shown().dialog!.key!;
  await pick();
  expect(shown().dialog).toMatchObject({ key: about, title: "Change your password" });
  await run({ type: "ask", question: null });
  expect(shown().dialog).toMatchObject({ key: "restore abc 0", title: "Replace every room?" });
  await run({ type: "confirm", block: null, about });
  expect(state.asked).not.toContain("POST /api/restore/abc");
  expect(state.asked).not.toContain("DELETE /api/restore/abc");
  await run({ type: "confirm", block: null, about: "restore abc 0" });
  expect(state.asked).toContain("POST /api/restore/abc");
});

it("lets go of a backup that was still waiting for its question when the page is left", async () => {
  const { start, run, pick, shown, state } = setUp();
  await start();
  await run({ type: "ask", question: { kind: "own-password" } });
  await pick();
  await run({ type: "route", route: { page: "rooms" } });
  expect(shown().dialog).toBeNull();
  expect(state.asked).toContain("DELETE /api/restore/abc");
});

it("names a room that has just opened, however many there are", async () => {
  const { start, run, pick, shown, state } = setUp();
  const rooms = Array.from({ length: 12 }, (_, n) => room(`r${n}`, `ROOM${n}`));
  state.storage = { ...state.storage, rooms };
  await start();
  await pick();
  const about = shown().dialog!.key!;
  expect(shown().dialog!.body).toContain("2 more");
  state.answers["POST /api/restore/abc"] = () => json({ reason: "rooms-changed" }, 409);
  state.storage = { ...state.storage, rooms: [...rooms, room("r99", "NPQRST")] };
  await run({ type: "confirm", block: null, about });
  expect(shown().dialog!.body).toContain("NPQRST");
  expect(shown().dialog!.body).toContain("3 more");
  // A yes to the list from before stays one to that list.
  state.now += REREAD_MS;
  await run({ type: "confirm", block: null, about });
  expect(state.sent).toHaveLength(1);
});

it("says which rooms the last backup was made without", async () => {
  const { start, view, state } = setUp();
  state.storage = { ...state.storage, backups: { ...BACKUPS, leftOut: ["r2", "gone"] } };
  await start();
  expect(view().backups!.leftOut).toContain("is without GHJKLM:");
});

it("keeps the welcome message and mods up when only what is stored can't be read", async () => {
  const { start, run, shown, state } = setUp();
  const page = () => shown().view as ContentView;
  const refresh = () => run({ type: "visible", visible: true });
  state.answers["GET /api/storage"] = () => json({ reason: "failed" }, 500);
  await start();
  expect(page()).toMatchObject({ players: { rule: "any" }, storage: null });
  expect(page().storageError).toContain("can't be shown");
  expect(shown().offline).toBe(false);
  delete state.answers["GET /api/storage"];
  await refresh();
  expect(page().storageError).toBe("");
  expect(page().storage!.total).toBe("2.8 MB");
  // What was read before stays, with the line above it.
  state.answers["GET /api/storage"] = () => json({ reason: "failed" }, 500);
  await refresh();
  expect(page().storageError).not.toBe("");
  expect(page().storage!.total).toBe("2.8 MB");
});

it("tells two backups of the same earlier day apart, in the list and before a restore", async () => {
  const { start, view, pick, shown, state } = setUp();
  const [nine, two] = [9, 14].map((hour) => new Date(2027, 0, 12, hour).getTime()) as [number, number];
  state.storage = {
    ...state.storage,
    backups: {
      ...BACKUPS,
      backups: [
        { id: "b", at: two, size: 1e6 },
        { id: "a", at: nine, size: 1e6 },
      ],
    },
  };
  state.answers["PUT /api/restore"] = () => json({ id: "abc", at: two, rooms: 3, elsewhere: false });
  await start();
  const rows = view().backups!.table.rows;
  expect(rows.map(({ cells }) => cells[0]!.text)).toEqual(["12 January, 2:00 PM", "12 January, 9:00 AM"]);
  expect(rows[0]!.cells[2]!.actions![0]!.name).toContain("12 January, 2:00 PM");
  await pick();
  expect(shown().dialog!.body).toContain("12 January, 2:00 PM");
});

it("blames nothing on the storage while the whole server is away", async () => {
  const { start, run, shown, state } = setUp();
  await start();
  const away = () => Promise.reject(new TypeError("fetch failed"));
  state.answers["GET /api/settings"] = away;
  state.answers["GET /api/storage"] = away;
  await run({ type: "visible", visible: true });
  expect(shown().offline).toBe(true);
  await run({ type: "find-mods", query: "x" });
  expect((shown().view as ContentView).storageError).toBe("");
});

it("asks less often while only the storage fails", async () => {
  const { start, state } = setUp();
  const asked = () => state.asked.filter((at) => at === "GET /api/storage").length;
  await start();
  await vi.advanceTimersByTimeAsync(300_000);
  const well = asked();
  state.answers["GET /api/storage"] = () => json({ reason: "failed" }, 500);
  await vi.advanceTimersByTimeAsync(300_000);
  expect(asked() - well).toBeLessThan(well / 3);
});

it("stops blaming the storage once the server is away, or the page was left", async () => {
  const { start, run, shown, state } = setUp();
  const page = () => shown().view as ContentView;
  state.answers["GET /api/storage"] = () => json({ reason: "failed" }, 500);
  await start();
  expect(page().storageError).not.toBe("");
  state.answers["GET /api/me"] = () => Promise.reject(new TypeError("fetch failed"));
  await run({ type: "visible", visible: true });
  expect(shown().offline).toBe(true);
  expect(page()).toMatchObject({ storageError: "", players: { rule: "any" } });

  delete state.answers["GET /api/me"];
  delete state.answers["GET /api/storage"];
  await run({ type: "route", route: { page: "rooms" } });
  const back = run({ type: "route", route: { page: "content" } });
  expect(page()?.storageError ?? "").toBe("");
  await back;
  expect(page().storage!.total).toBe("2.8 MB");
});

it("drops the storage notice also when the storage is back as the settings fail", async () => {
  const { start, run, shown, state } = setUp();
  state.answers["GET /api/storage"] = () => json({ reason: "failed" }, 500);
  await start();
  delete state.answers["GET /api/storage"];
  state.answers["GET /api/settings"] = () => Promise.reject(new TypeError("fetch failed"));
  await run({ type: "visible", visible: true });
  expect(shown().offline).toBe(true);
  expect(shown().view).toMatchObject({ storageError: "", storage: { total: "2.8 MB" } });
});

it("says before a restore that the backup is from another server, and what that means for its players", async () => {
  const { start, pick, run, shown, state } = setUp();
  await start();
  await pick();
  expect(shown().dialog!.body).not.toContain("another server");
  await run({ type: "ask", question: null });
  state.answers["PUT /api/restore"] = () => json({ id: "abc", at: NOW - 1.08e7, rooms: 3, elsewhere: true });
  await pick();
  expect(shown().dialog!.body).toContain("It is from another server.");
});
