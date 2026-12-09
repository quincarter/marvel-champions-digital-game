import { describe, expect, it, vi } from "vitest";
import { SAVE_SCHEMA, type SaveMeta } from "../../engine/game-storage.js";
import { PastGamesState, PastGamesStore, type PastGamesKept } from "../../shared/stores/past-games.store.js";
import { PastGamesFlow } from "./flow.js";

// The page model draws through the UI kit and the actions reach the replay machinery: nothing here draws.
vi.mock("./past-games-page-model.js", () => ({ buildPastGamesPage: vi.fn() }));
vi.mock("./past-games-actions.js", () => ({
  PastGamesActions: class {
    act = vi.fn();
  },
}));

const at = (y: number, m: number, d: number): number => new Date(y, m - 1, d, 12).getTime();

const saved = (id: string, createdAt: number, platform: string): SaveMeta =>
  ({
    id,
    schema: SAVE_SCHEMA,
    config: { scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 },
    createdAt,
    updatedAt: createdAt + 1,
    status: "won",
    round: 3,
    commandCount: 40,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
    lastPlayedOn: { platform },
  }) as unknown as SaveMeta;

const SAVES = [
  saved("a", at(2026, 11, 1), "windows"),
  saved("b", at(2026, 11, 20), "android"),
  saved("c", at(2026, 12, 5), "windows"),
];

function setup(options: { fail?: boolean; saves?: readonly SaveMeta[]; folded?: readonly string[] } = {}) {
  const kept: PastGamesKept = { filter: "all", query: "", listTop: 0, selectedId: null };
  const st = new PastGamesState({}, kept);
  const all = options.saves ?? SAVES;
  st.saves = all;
  st.rows = all.map((save) => ({ id: save.id })) as never;
  const store = new PastGamesStore(st);
  const focusKey = vi.fn();
  const timers: (() => void)[] = [];
  const del = vi.fn(async (ids: readonly string[]) => {
    if (options.fail) throw new Error("disk full");
    return ids.length;
  });
  const list = vi.fn(async () => SAVES.filter((s) => s.id !== "a"));
  const flow = new PastGamesFlow({
    host: { leave: vi.fn(), launch: vi.fn(), alive: () => true } as never,
    store,
    focus: { focusKey },
    afterDraw: vi.fn(async () => true),
    page: () => null,
    later: (fn) => timers.push(fn),
    saves: { delete: del, list, folded: async () => new Set(options.folded ?? []) },
    now: () => at(2026, 12, 9),
  });
  return { flow, st, del, list, focusKey, kept };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

describe("Past games: remove from history", () => {
  it("the Remove action asks first, about that game, and focuses Cancel", async () => {
    const s = setup();
    s.flow.heard({ type: "action", id: "b", action: "remove" });
    expect(s.st.removal).toMatchObject({ mode: "one", id: "b" });
    expect(s.del).not.toHaveBeenCalled();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("remove:cancel");
  });

  it("Cancel and B close the sheet without deleting anything", async () => {
    const s = setup();
    s.flow.heard({ type: "action", id: "b", action: "remove" });
    s.flow.heard({ type: "remove-cancel" });
    expect(s.st.removal).toBeNull();
    s.flow.heard({ type: "remove-open" });
    s.flow.cancel();
    expect(s.st.removal).toBeNull();
    expect(s.del).not.toHaveBeenCalled();
  });

  it("confirming one game deletes it, reads the saves again, closes the sheet and says so", async () => {
    const s = setup();
    s.flow.heard({ type: "action", id: "a", action: "remove" });
    s.flow.heard({ type: "remove-confirm" });
    expect(s.st.removal!.busy).toBe(true);
    await flush();
    expect(s.del).toHaveBeenCalledWith(["a"]);
    expect(s.st.removal).toBeNull();
    expect(s.st.saves!.map((save) => save.id)).toEqual(["b", "c"]);
    expect(s.st.status!.text).toBe("Removed 1 game from your history.");
  });

  it("several delete exactly what the filters pick among the listed games, whatever the tab", async () => {
    const s = setup();
    s.kept.filter = "lost";
    s.flow.heard({ type: "remove-open" });
    s.flow.heard({ type: "remove-toggle", group: "platform", value: "windows" });
    s.flow.heard({ type: "remove-day", edge: "to", day: "2026-11-30" });
    s.flow.heard({ type: "remove-confirm" });
    await flush();
    expect(s.del).toHaveBeenCalledWith(["a"]);
    expect(s.st.status!.text).toBe("Removed 1 game from your history.");
  });

  it("a platform chip toggles, and a preset sets the 'to' day and clears when pressed again", () => {
    const s = setup();
    s.flow.heard({ type: "remove-open" });
    s.flow.heard({ type: "remove-toggle", group: "platform", value: "android" });
    expect([...s.st.removal!.platforms]).toEqual(["android"]);
    s.flow.heard({ type: "remove-toggle", group: "platform", value: "android" });
    expect(s.st.removal!.platforms.size).toBe(0);
    s.flow.heard({ type: "remove-older", days: 30 });
    expect(s.st.removal).toMatchObject({ to: "2026-11-09", older: 30 });
    s.flow.heard({ type: "remove-older", days: 30 });
    expect(s.st.removal).toMatchObject({ to: "", older: null });
    s.flow.heard({ type: "remove-older", days: 30 });
    s.flow.heard({ type: "remove-day", edge: "to", day: "2026-11-15" });
    expect(s.st.removal).toMatchObject({ to: "2026-11-15", older: null });
  });

  it("with no filter chosen there is nothing to confirm", async () => {
    const s = setup();
    s.flow.heard({ type: "remove-open" });
    s.flow.heard({ type: "remove-confirm" });
    await flush();
    expect(s.del).not.toHaveBeenCalled();
    expect(s.st.removal!.busy).toBe(false);
  });

  it("a campaign game whose result is in no campaign log is not offered, one or several; a folded one is", async () => {
    const campaignGame = (id: string, at0: number): SaveMeta =>
      ({ ...saved(id, at0, "windows"), campaignId: "c1", campaignNodeId: "n1" }) as SaveMeta;
    const s = setup({ saves: [campaignGame("u", at(2026, 11, 1)), campaignGame("f", at(2026, 11, 2))], folded: ["f"] });
    s.flow.loaded(s.st.saves!);
    await flush();
    s.flow.heard({ type: "remove-open" });
    s.flow.heard({ type: "remove-toggle", group: "platform", value: "windows" });
    s.flow.heard({ type: "remove-confirm" });
    await flush();
    expect(s.del).toHaveBeenCalledWith(["f"]);
  });

  it("before the campaign logs are read no campaign game is offered", () => {
    const campaignGame = { ...saved("u", at(2026, 11, 1), "windows"), campaignId: "c1" } as SaveMeta;
    const s = setup({ saves: [campaignGame] });
    s.flow.heard({ type: "action", id: "u", action: "remove" });
    s.flow.heard({ type: "remove-confirm" });
    expect(s.del).not.toHaveBeenCalled();
  });

  it("a failed delete keeps the sheet up with the reason, and reads the saves again for the counts", async () => {
    const s = setup({ fail: true });
    s.flow.heard({ type: "action", id: "a", action: "remove" });
    s.flow.heard({ type: "remove-confirm" });
    await flush();
    expect(s.st.removal).toMatchObject({ busy: false, error: "Could not remove: disk full" });
    expect(s.list).toHaveBeenCalledTimes(1);
    expect(s.st.saves!.map((save) => save.id)).toEqual(["b", "c"]);
  });

  it("a second Remove while one runs, and a sheet over a running action, change nothing", async () => {
    const s = setup();
    s.st.busy = { id: "a", action: "share" };
    s.flow.heard({ type: "remove-open" });
    expect(s.st.removal).toBeNull();
    s.st.busy = null;
    s.flow.heard({ type: "action", id: "a", action: "remove" });
    s.flow.heard({ type: "remove-confirm" });
    s.flow.heard({ type: "remove-confirm" });
    await flush();
    expect(s.del).toHaveBeenCalledTimes(1);
  });

  it("the tabs do not step under the sheet", () => {
    const s = setup();
    s.flow.heard({ type: "remove-open" });
    s.flow.stepFilter(1);
    expect(s.kept.filter).toBe("all");
  });
});
