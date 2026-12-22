import type { AdminMe, AdminSettings, AdminSettingsChange, AdminStoreMod } from "../api/admin-api.types.js";
import { type AdminCommand, type AdminSnapshot, type ContentView, FIRST_SNAPSHOT } from "../protocol/admin-protocol.js";
import { AdminHost } from "./admin-host.js";

const NOW = 1_800_000_000_000;
const OWNER = { name: "admin", role: "owner", disabled: false, mustChange: false, toSetUp: false } as AdminMe;
const STORE: AdminStoreMod[] = ["a", "b", "c"].map((id) => ({ id, name: `Pack ${id}`, creator: "Ava", needs: [] }));
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { date: new Date(NOW).toUTCString() } });

const changed = (settings: AdminSettings, { chosenMods, ...rest }: AdminSettingsChange): AdminSettings => {
  const mods = [...new Set([...settings.chosenMods, ...(chosenMods?.add ?? [])])];
  return { ...settings, ...rest, chosenMods: mods.filter((id) => !chosenMods?.remove?.includes(id)) } as AdminSettings;
};

/** A server that keeps the welcome message and the mods, with a mod store that can be away. */
function setUp(over: Partial<AdminSettings> = {}, user: AdminMe = OWNER) {
  const state = {
    settings: { welcome: "", modRule: "any", chosenMods: [], ...over } as unknown as AdminSettings,
    asked: [] as string[],
    changes: [] as unknown[],
    store: STORE as AdminStoreMod[] | null,
    refuse: "",
    /** Reading the settings never finishes. */
    hold: false,
    slowStore: false,
  };
  const fetch = async (path: string, init: RequestInit): Promise<Response> => {
    const at = `${init.method} ${path}`;
    state.asked.push(at);
    switch (at) {
      case "GET /api/server":
        return json({ name: "Attic" });
      case "GET /api/me":
        return json({ user });
      case "GET /api/rooms":
        return json({ rooms: [] });
      case "GET /api/storage":
        return json({ rooms: [], backups: null });
      case "GET /api/settings":
        return state.hold ? new Promise<Response>(() => {}) : json(state.settings);
      case "PATCH /api/settings":
        state.changes.push(JSON.parse(init.body as string));
        if (state.refuse) return json({ reason: state.refuse }, 400);
        state.settings = changed(state.settings, JSON.parse(init.body as string));
        return json(state.settings);
      case "GET /api/mods":
        if (state.slowStore) return new Promise<Response>(() => {});
        return state.store ? json({ mods: state.store }) : json({ reason: "no-store" }, 502);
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
  const send = (command: AdminCommand) => host.handle(command);
  const start = () => send({ type: "start", language: "en", route: { page: "content" }, visible: true });
  const players = () => (shown.view as ContentView | null)?.players;
  const chosen = () => players()?.mods?.chosen.map(({ id }) => id);
  return { state, send, start, players, chosen, shown: () => shown };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the content page", () => {
  it("is an owner's, and asks for the mod store only while there is a list to choose from", async () => {
    const { start, state, players, send } = setUp({ welcome: "Hi" });
    await start();
    expect(players()).toEqual({ welcome: "Hi", rule: "any", mods: null });
    expect(state.asked).not.toContain("GET /api/mods");
    await send({ type: "save-settings", change: { modRule: "chosen" } });
    expect(players()?.mods?.search.found).toHaveLength(3);
    // Every refresh of the page asks for the settings, and never again for the store.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(state.asked.filter((at) => at === "GET /api/mods")).toHaveLength(1);

    const moderator = setUp({}, { ...OWNER, role: "moderator" });
    await moderator.start();
    expect(moderator.shown().view).toBeNull();
    expect(moderator.state.asked).not.toContain("GET /api/settings");
  });

  it("saves a welcome message tidied, says what became of it, and never sends one that is too long", async () => {
    const { start, send, state, shown, players } = setUp();
    await start();
    await send({ type: "save-welcome", text: "  Be kind.\n" });
    expect(state.changes).toEqual([{ welcome: "Be kind." }]);
    expect(players()?.welcome).toBe("Be kind.");
    expect(shown().form).toMatchObject({ field: "welcome", done: "Message saved.", error: "" });
    await send({ type: "save-welcome", text: "x".repeat(281) });
    expect(state.changes).toHaveLength(1);
    expect(shown().form).toMatchObject({ field: "welcome", done: "", error: "Use at most 280 characters." });
    await send({ type: "save-welcome", text: " " });
    expect(shown().form).toMatchObject({ field: "welcome", done: "Message removed." });
  });

  it("shows the saved message at once, before the page is read again", async () => {
    const { start, send, state, players } = setUp({ welcome: "Old" });
    await start();
    state.hold = true;
    void send({ type: "save-welcome", text: "New" });
    await vi.advanceTimersByTimeAsync(0);
    expect(players()?.welcome).toBe("New");
  });

  it("adds and removes one after another, each on the list as the server has it, another owner's change included", async () => {
    const { start, send, state, chosen } = setUp({ modRule: "chosen", chosenMods: ["a"] });
    await start();
    await Promise.all([
      send({ type: "choose-mod", id: "b", on: true }),
      send({ type: "choose-mod", id: "b", on: true }),
      send({ type: "choose-mod", id: "a", on: false }),
    ]);
    expect(state.changes).toEqual([{ chosenMods: { add: ["b"] } }, { chosenMods: { remove: ["a"] } }]);
    expect(chosen()).toEqual(["b"]);
    state.settings = { ...state.settings, chosenMods: ["b", "theirs"] };
    await send({ type: "choose-mod", id: "c", on: true });
    expect(chosen(), "before this panel had read it").toEqual(["b", "theirs", "c"]);
  });

  it("adds what a mod needs along with it, and leaves that when the mod is taken off", async () => {
    const { start, send, state, chosen } = setUp({ modRule: "chosen" });
    state.store = [{ ...STORE[0]!, needs: ["b", "c"] }, ...STORE.slice(1)];
    await start();
    await send({ type: "choose-mod", id: "a", on: true });
    expect(chosen()).toEqual(["a", "b", "c"]);
    await send({ type: "choose-mod", id: "a", on: false });
    expect(chosen()).toEqual(["b", "c"]);
  });

  it("says beside the mods that the list is full", async () => {
    const { start, send, state, shown } = setUp({ modRule: "chosen" });
    await start();
    state.refuse = "too-many-mods";
    await send({ type: "choose-mod", id: "a", on: true });
    expect(shown().form).toMatchObject({ field: "chosenMods", error: expect.stringContaining("100") });
  });

  it("doesn't hold up a press while the store is slow to answer", async () => {
    const { start, send, state, chosen } = setUp({ modRule: "chosen", chosenMods: ["a", "b"] });
    state.slowStore = true;
    await start();
    void send({ type: "choose-mod", id: "a", on: false });
    void send({ type: "choose-mod", id: "b", on: false });
    await vi.advanceTimersByTimeAsync(0);
    expect(chosen()).toEqual([]);
    expect(state.asked.filter((at) => at === "GET /api/mods")).toHaveLength(1);
  });

  it("works while the store can't be read, and finds it once it can", async () => {
    const { start, send, state, players, chosen } = setUp({ modRule: "chosen" });
    state.store = null;
    await start();
    await vi.advanceTimersByTimeAsync(0);
    expect(players()?.mods?.search).toMatchObject({ found: [], note: expect.stringContaining("can't read") });
    await send({ type: "find-mods", query: "my-own" });
    expect(players()?.mods?.search.found).toMatchObject([{ id: "my-own" }]);
    await send({ type: "choose-mod", id: "my-own", on: true });
    expect(chosen()).toEqual(["my-own"]);
    state.store = STORE;
    await send({ type: "find-mods", query: "" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(players()?.mods?.search.found).toHaveLength(3);
  });
});
