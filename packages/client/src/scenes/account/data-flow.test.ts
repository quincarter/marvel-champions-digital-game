import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const io = vi.hoisted(() => ({
  pickSaveFile: vi.fn(),
  deliverSaveFile: vi.fn(),
  exportSaveData: vi.fn(),
  addSaveData: vi.fn(),
  gamesToAdd: vi.fn(),
  savesHere: vi.fn(),
  reread: vi.fn(),
  isOn: vi.fn(),
  syncNow: vi.fn(),
  whileSyncPaused: vi.fn(),
  installed: vi.fn(),
  leavePendingMods: vi.fn(),
  replaceSaveData: vi.fn(),
  replaceWouldDelete: vi.fn(),
}));
vi.mock("../../save-data/file-transfer.js", () => ({
  pickSaveFile: io.pickSaveFile,
  deliverSaveFile: io.deliverSaveFile,
}));
vi.mock("../../save-data/save-data.js", () => ({ exportSaveData: io.exportSaveData }));
vi.mock("../../save-data/add-save-data.js", () => ({
  ADD_ALL: { games: null, rest: true },
  addSaveData: io.addSaveData,
  gamesToAdd: io.gamesToAdd,
  savesHere: io.savesHere,
}));
vi.mock("../save-data/missing-mods.js", () => ({ installedIn: io.installed }));
vi.mock("../../packs/active-packs.js", () => ({ sharedPackStore: () => ({}) }));
vi.mock("../../save-data/pending-mods.js", () => ({ leavePendingMods: io.leavePendingMods }));
vi.mock("../../sync/sync-wiring.js", () => ({
  describeGameMeta: () => "Rhino · Spider-Man",
  rereadSavedData: io.reread,
  syncService: () => ({ isOn: io.isOn, syncNow: io.syncNow, whileSyncPaused: io.whileSyncPaused }),
}));

import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { AccountStore, setAccountController } from "../../shared/stores/account.store.js";
import type { AccountController } from "../../shared/stores/account.store.types.js";
import { SyncLockRefused } from "../../sync/sync-service.js";
import { onSaveDataChanged } from "../../sync/save-data-changed.js";
import { AccountFlow } from "./flow.js";

const glyphs = { glyph: () => undefined } as unknown as ControlGlyphs;
const size = { width: 1024, height: 768 };
const file = {
  exportedAt: 1_700_000_000_000,
  appVersion: "1",
  localStorage: {},
  databases: { "mc-saves": { stores: { games: [{}, {}] } } },
};
const outcome = {
  added: { games: 1, campaigns: 0, decks: 0 },
  present: 1,
  copiesSkipped: 0,
  progress: false,
};

function setup() {
  setAccountController({
    status: () => ({ kind: "signed-in", accountId: "x", devices: [] }),
    busy: () => false,
    inApp: () => false,
    forApp: () => false,
    leavePage: () => undefined,
  } as unknown as AccountController);
  const leave = vi.fn();
  const launch = vi.fn();
  const store = new AccountStore();
  const flow = new AccountFlow({
    host: { leave, launch, isActive: () => false } as unknown as ScreenHost,
    store,
    replaceSaveData: io.replaceSaveData,
    replaceWouldDelete: io.replaceWouldDelete,
  });
  return { flow, store, leave, launch, data: store.st.data, model: () => flow.build(size, glyphs) };
}

const idle = (t: ReturnType<typeof setup>) => vi.waitFor(() => expect(t.data.busy).toBeNull());

async function withFile() {
  const t = setup();
  t.flow.heard({ type: "data-import" });
  await idle(t);
  return t;
}

let pushed: string[] = [];
let unlisten = () => {};

beforeEach(() => {
  vi.resetAllMocks();
  pushed = [];
  unlisten = onSaveDataChanged((reason) => pushed.push(reason));
  io.pickSaveFile.mockResolvedValue({ ok: true, file });
  io.gamesToAdd.mockResolvedValue([
    { game: { id: "new", status: "won", updatedAt: 2_000 }, here: false },
    { game: { id: "old", status: "active", updatedAt: 1_000 }, here: true },
  ]);
  io.savesHere.mockResolvedValue({ games: 1, campaigns: 0, decks: 0 });
  io.addSaveData.mockResolvedValue(outcome);
  io.exportSaveData.mockResolvedValue({ packs: [] });
  io.deliverSaveFile.mockResolvedValue(undefined);
  io.isOn.mockReturnValue(true);
  io.syncNow.mockResolvedValue({ ok: true });
  io.whileSyncPaused.mockImplementation((work: () => Promise<unknown>) => work());
  io.replaceWouldDelete.mockResolvedValue({ ok: true, games: 1, campaigns: 0, decks: 0, shown: "first" });
});

afterEach(() => {
  unlisten();
  setAccountController(null);
});

describe("Your data: export", () => {
  it("syncs first, then writes the file once however often it is pressed", async () => {
    const t = setup();
    t.flow.heard({ type: "data-export" });
    t.flow.heard({ type: "data-export" });
    await idle(t);
    expect(io.syncNow).toHaveBeenCalledTimes(1);
    expect(io.deliverSaveFile).toHaveBeenCalledTimes(1);
    expect(t.model().data?.status).toEqual({ tone: "ok", text: "Exported." });
  });

  it("goes on when the sync fails, and says the file holds this device's saves", async () => {
    io.syncNow.mockRejectedValue(new Error("offline"));
    const t = setup();
    t.flow.heard({ type: "data-export" });
    await idle(t);
    expect(io.deliverSaveFile).toHaveBeenCalledTimes(1);
    expect(t.model().data?.status?.text).toMatch(/what is on this device/);
  });

  it("does not sync with no link", async () => {
    io.isOn.mockReturnValue(false);
    const t = setup();
    t.flow.heard({ type: "data-export" });
    await idle(t);
    expect(io.syncNow).not.toHaveBeenCalled();
    expect(t.model().data?.status?.text).toBe("Exported.");
  });

  it("keeps a file the share sheet refused for the next press", async () => {
    io.deliverSaveFile.mockRejectedValueOnce(new DOMException("stale", "NotAllowedError"));
    const t = setup();
    t.flow.heard({ type: "data-export" });
    await idle(t);
    expect(t.model().data?.status?.text).toMatch(/again/);
    t.flow.heard({ type: "data-export" });
    await idle(t);
    expect(io.exportSaveData).toHaveBeenCalledTimes(1);
    expect(io.syncNow).toHaveBeenCalledTimes(1);
    expect(t.model().data?.status?.text).toBe("Exported.");
  });
});

describe("Your data: import", () => {
  it("opens one picker for a double press, and previews the file beside this device", async () => {
    const t = setup();
    t.flow.heard({ type: "data-import" });
    t.flow.heard({ type: "data-import" });
    await idle(t);
    expect(io.pickSaveFile).toHaveBeenCalledTimes(1);
    const model = t.model();
    expect(model.importing?.file.lines[0]).toBe("2 games, 0 campaigns and 0 decks");
    expect(model.importing?.here.lines[0]).toBe("1 game, 0 campaigns and 0 decks");
    expect(model.devices).toBeNull();
    expect(model.profile).toBeNull();
  });

  it("shows a bad file's problem and no preview", async () => {
    io.pickSaveFile.mockResolvedValue({ ok: false, error: "Not a save file." });
    const t = await withFile();
    expect(t.model().importing).toBeNull();
    expect(t.model().data?.status).toEqual({ tone: "error", text: "Problem: Not a save file." });
  });

  it("does nothing for a closed picker", async () => {
    io.pickSaveFile.mockResolvedValue(null);
    const t = await withFile();
    expect(t.model().data?.status).toBeNull();
  });

  it("writes nothing on Cancel", async () => {
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "cancel" });
    expect(t.model().data).not.toBeNull();
    expect(io.addSaveData).not.toHaveBeenCalled();
    expect(io.whileSyncPaused).not.toHaveBeenCalled();
    expect(pushed).toEqual([]);
  });

  it("adds everything once with sync paused, reads the saves again and pushes", async () => {
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(io.whileSyncPaused).toHaveBeenCalledTimes(1);
    expect(io.addSaveData).toHaveBeenCalledExactlyOnceWith(file, { games: null, rest: true });
    expect(io.reread).toHaveBeenCalledTimes(1);
    expect(pushed).toEqual(["game"]);
    expect(t.model().data?.status?.text).toBe("Added 1 game, 0 campaigns and 0 decks. 1 was already here.");
  });

  it("adds only the ticked games", async () => {
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "games" });
    expect(t.model().picking?.rows.map((row) => [row.id, row.checked, row.here])).toEqual([
      ["new", true, false],
      ["old", false, true],
    ]);
    t.flow.heard({ type: "pick-toggle", id: "old" });
    t.flow.heard({ type: "pick-all", all: false });
    expect(t.model().picking?.add).toEqual({ label: "Add 0 games", disabled: true });
    t.flow.heard({ type: "pick-add" });
    expect(io.addSaveData).not.toHaveBeenCalled();
    t.flow.heard({ type: "pick-toggle", id: "new" });
    t.flow.heard({ type: "pick-add" });
    await idle(t);
    expect(io.addSaveData).toHaveBeenCalledExactlyOnceWith(file, { games: new Set(["new"]), rest: false });
  });

  it("steps back from the checklist, then the preview, then leaves", async () => {
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "games" });
    t.flow.cancel();
    expect(t.model().importing).not.toBeNull();
    t.flow.back();
    expect(t.model().data).not.toBeNull();
    expect(t.leave).not.toHaveBeenCalled();
    t.flow.cancel();
    expect(t.leave).toHaveBeenCalledTimes(1);
  });

  it("can't be left while adding", async () => {
    let done = (_: typeof outcome) => {};
    io.addSaveData.mockReturnValue(new Promise((resolve) => (done = resolve)));
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await vi.waitFor(() => expect(io.addSaveData).toHaveBeenCalled());
    t.flow.cancel();
    expect(t.model().importing?.busy).toBe(true);
    expect(t.leave).not.toHaveBeenCalled();
    done(outcome);
    await idle(t);
  });

  it("says when sync could not be paused, and keeps the preview to try again", async () => {
    io.whileSyncPaused.mockRejectedValue(new SyncLockRefused());
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(io.addSaveData).not.toHaveBeenCalled();
    expect(io.reread).not.toHaveBeenCalled();
    expect(t.model().importing?.status?.text).toMatch(/nothing was added/);
  });

  it("says storage is full, and still reads again what did go in", async () => {
    io.addSaveData.mockRejectedValue(new DOMException("full", "QuotaExceededError"));
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(t.model().importing?.status?.text).toMatch(/out of storage space/);
    expect(io.reread).toHaveBeenCalledTimes(1);
    expect(pushed).toEqual(["game"]);
  });
});

describe("Your data: what follows a step", () => {
  const landing = (t: ReturnType<typeof setup>) => t.flow.takeLanding();

  it("moves the focus with each step, once", async () => {
    const t = await withFile();
    expect(landing(t)).toEqual({ focus: ["import-all"], reveal: false });
    expect(landing(t)).toBeNull();
    t.flow.heard({ type: "import-choice", choice: "games" });
    expect(landing(t)?.focus).toEqual(["pick:new", "pick-add"]);
    t.flow.cancel();
    expect(landing(t)?.focus).toEqual(["import-all"]);
    t.flow.heard({ type: "import-choice", choice: "cancel" });
    expect(landing(t)?.focus).toEqual(["data-import"]);
    t.flow.heard({ type: "data-import" });
    await idle(t);
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(landing(t)).toEqual({ focus: ["data-import"], reveal: true });
  });

  it("can be left while waiting for sync to pause, and then writes nothing", async () => {
    let release = () => {};
    io.whileSyncPaused.mockImplementation(async (work: () => Promise<unknown>) => {
      await new Promise<void>((resolve) => (release = resolve));
      return work();
    });
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await vi.waitFor(() => expect(io.whileSyncPaused).toHaveBeenCalled());
    t.flow.cancel();
    expect(t.data.busy).toBeNull();
    expect(t.model().data).not.toBeNull();
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(io.addSaveData).not.toHaveBeenCalled();
    expect(io.reread).not.toHaveBeenCalled();
    expect(pushed).toEqual([]);
    expect(t.model().data?.status).toBeNull();
  });

  it("names the file's mods this device lacks and opens Save data's reinstall step for them", async () => {
    const pack = (id: string, name: string) => ({ id, name, version: "1.0.0", kind: "hero", fromStore: true });
    io.pickSaveFile.mockResolvedValue({ ok: true, file: { ...file, packs: [pack("a", "Alpha"), pack("b", "Beta")] } });
    io.installed.mockResolvedValue(new Map([["a", {}]]));
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(t.model().data?.mods?.text).toBe("The file also lists mods this device doesn't have: Beta.");
    expect(io.leavePendingMods).not.toHaveBeenCalled();
    t.flow.heard({ type: "data-mods" });
    expect(io.leavePendingMods).toHaveBeenCalledExactlyOnceWith([pack("b", "Beta")]);
    expect(t.launch).toHaveBeenCalledExactlyOnceWith("SaveDataOverlay", { offerMods: true });
  });

  it("says when only progress came in, and when a copy was left out", async () => {
    const none = { games: 0, campaigns: 0, decks: 0 };
    io.addSaveData.mockResolvedValue({ added: none, present: 0, copiesSkipped: 1, progress: true });
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "all" });
    await idle(t);
    expect(t.model().data?.status?.text).toMatch(/^Added unlocks and progress\. 1 online campaign copy was left out/);
  });

  it("leaves out a date no calendar holds", async () => {
    io.pickSaveFile.mockResolvedValue({ ok: true, file: { ...file, exportedAt: 1e20 } });
    io.gamesToAdd.mockResolvedValue([{ game: { id: "new", status: "won", updatedAt: 1e20 }, here: false }]);
    const t = await withFile();
    expect(t.model().importing?.file.lines).toHaveLength(1);
    t.flow.heard({ type: "import-choice", choice: "games" });
    expect(t.model().picking?.rows[0]?.meta).toBe("Won");
  });
});

describe("Your data: replace", () => {
  const done = { ok: true as const, games: 2, campaigns: 0, decks: 0, copiesSkipped: 0, uploaded: true };
  const asked = async () => {
    const t = await withFile();
    t.flow.heard({ type: "import-choice", choice: "replace" });
    await idle(t);
    return t;
  };

  it("asks with the counts found after a sync, not the device's when the file was picked", async () => {
    io.replaceWouldDelete.mockResolvedValue({ ok: true, games: 7, campaigns: 1, decks: 2, shown: "first" });
    const t = await asked();
    expect(t.model().replacing?.lines[0]).toMatch(/^Deleted: this account's 7 games, 1 campaign and 2 decks/);
  });

  it("asks nothing when the account can't be counted, and says why", async () => {
    io.replaceWouldDelete.mockResolvedValue({ ok: false, reason: "offline" });
    const t = await asked();
    expect(t.model().replacing).toBeNull();
    expect(t.model().importing?.status?.text).toMatch(/nothing was changed/);
  });

  it("counts again after a backup, whose sync may bring saves in", async () => {
    const t = await asked();
    io.replaceWouldDelete.mockResolvedValue({ ok: true, games: 3, campaigns: 0, decks: 0, shown: "second" });
    io.replaceSaveData.mockResolvedValue(done);
    t.flow.heard({ type: "replace-backup" });
    await idle(t);
    expect(t.model().replacing?.lines[0]).toMatch(/3 games/);
    t.flow.heard({ type: "replace-confirm" });
    await idle(t);
    expect(io.replaceSaveData).toHaveBeenCalledExactlyOnceWith(file, "second");
  });

  it("shows the new counts and asks again when the saves changed", async () => {
    const t = await asked();
    io.replaceSaveData.mockResolvedValue({ ok: false, reason: "saves-changed" });
    io.replaceWouldDelete.mockResolvedValue({ ok: true, games: 4, campaigns: 0, decks: 0, shown: "second" });
    t.flow.heard({ type: "replace-confirm" });
    await idle(t);
    expect(t.model().replacing?.lines[0]).toMatch(/4 games/);
    expect(t.model().replacing?.status?.text).toMatch(/changed since you were asked/);
  });

  it("says nothing on the screen returned to when left while counting again", async () => {
    const t = await asked();
    io.replaceSaveData.mockResolvedValue({ ok: false, reason: "saves-changed" });
    let finish = (_: unknown) => {};
    io.replaceWouldDelete.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    t.flow.heard({ type: "replace-confirm" });
    await vi.waitFor(() => expect(io.replaceWouldDelete).toHaveBeenCalledTimes(2));
    t.flow.cancel();
    finish({ ok: true, games: 4, campaigns: 0, decks: 0, shown: "second" });
    await idle(t);
    await Promise.resolve();
    expect(t.model().importing?.status ?? null).toBeNull();
  });

  it("says when the account has not had it all yet", async () => {
    io.replaceSaveData.mockResolvedValue({ ...done, uploaded: false });
    const t = await asked();
    t.flow.heard({ type: "replace-confirm" });
    await idle(t);
    expect(t.model().data?.status?.text).toMatch(/at the next sync/);
  });

  it("drops the question and says to restart when the saves wait to be restored", async () => {
    io.replaceSaveData.mockResolvedValue({ ok: false, reason: "recovery-pending" });
    const t = await asked();
    t.flow.heard({ type: "replace-confirm" });
    await idle(t);
    expect(t.model().replacing).toBeNull();
    expect(t.model().importing).toBeNull();
    expect(t.model().data?.status?.text).toMatch(/open it again/);
  });

  it("asks first, naming both sides, with the focus on Cancel", async () => {
    const t = await asked();
    expect(io.replaceSaveData).not.toHaveBeenCalled();
    const lines = t.model().replacing?.lines ?? [];
    expect(lines[0]).toBe("Deleted: this account's 1 game, 0 campaigns and 0 decks, and its unlocks and progress.");
    expect(lines[1]).toBe("In their place: the file's 2 games, 0 campaigns and 0 decks, unlocks and progress.");
    expect(t.flow.takeLanding()?.focus).toEqual(["replace-cancel"]);
  });

  it("goes back to the preview on Cancel, Back or Escape, replacing nothing", async () => {
    const t = await asked();
    for (const leave of [() => t.flow.heard({ type: "replace-cancel" }), () => t.flow.cancel(), () => t.flow.back()]) {
      leave();
      expect(t.model().importing).not.toBeNull();
      t.flow.heard({ type: "import-choice", choice: "replace" });
      await idle(t);
    }
    expect(io.replaceSaveData).not.toHaveBeenCalled();
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("exports a backup and stays on the question", async () => {
    const t = await asked();
    t.flow.heard({ type: "replace-backup" });
    await idle(t);
    expect(io.deliverSaveFile).toHaveBeenCalledTimes(1);
    expect(t.model().replacing?.status?.text).toBe("Exported.");
  });

  it("replaces once, can't be left meanwhile, and says what the account holds", async () => {
    let finish = (_: typeof done) => {};
    io.replaceSaveData.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const t = await asked();
    t.flow.heard({ type: "replace-confirm" });
    t.flow.heard({ type: "replace-confirm" });
    t.flow.cancel();
    t.flow.back();
    expect(t.model().replacing?.replacing).toBe(true);
    expect(t.leave).not.toHaveBeenCalled();
    finish(done);
    await idle(t);
    expect(io.replaceSaveData).toHaveBeenCalledExactlyOnceWith(file, "first");
    expect(t.model().data?.status?.text).toBe("Replaced. Your account now holds 2 games, 0 campaigns and 0 decks.");
    expect(t.flow.takeLanding()).toEqual({ focus: ["data-import"], reveal: true });
  });

  it.each(["offline", "busy", "game-open", "unknown-pages", "too-large", "storage", "empty", "failed", "newer"])(
    "says why it did nothing (%s) and keeps the question",
    async (reason) => {
      io.replaceSaveData.mockResolvedValue({ ok: false, reason });
      const t = await asked();
      t.flow.heard({ type: "replace-confirm" });
      await idle(t);
      expect(t.model().replacing?.status).toMatchObject({ tone: "error" });
      expect(t.model().replacing?.status?.text).toMatch(/nothing was changed/);
    },
  );

  it("words a thrown error as a failure", async () => {
    io.replaceSaveData.mockRejectedValue(new Error("boom"));
    const t = await asked();
    t.flow.heard({ type: "replace-confirm" });
    await idle(t);
    expect(t.model().replacing?.status?.text).toMatch(/couldn't be replaced/);
  });

  it("is never offered for an empty file", async () => {
    io.pickSaveFile.mockResolvedValue({ ok: true, file: { ...file, databases: {} } });
    const t = await asked();
    expect(t.model().importing?.choices.map((choice) => choice.key)).toEqual(["all", "games", "cancel"]);
    expect(t.model().replacing).toBeNull();
  });
});
