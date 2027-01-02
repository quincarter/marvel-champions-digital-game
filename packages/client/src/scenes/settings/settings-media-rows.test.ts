// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DownloadSummary } from "../../view/media-download-model.js";
import type { SettingsItem } from "./settings-items.js";
import { MEDIA_SETUP_KEY, readMediaSetup } from "../../view/media-setup-model.js";
import { firstStopOf } from "./settings-compose.js";
import { mediaRow, offerV2Art, refetchCardsAfterRemoval } from "./settings-media-rows.js";
import { t } from "../../i18n/translate.js";
import { setCardArtStyle } from "../../art/art-source.js";
import type { MediaFolderOutcome } from "../../shared/stores/media-folder.store.js";

const pack = (name: string, dir: string, size = 100e6) => ({ name, dir, size, url: "", sha256: "aa" });
const PACKS = [pack("card-art-core", "assets/card-art/bundles/cards"), pack("music-title", "music/title")];
const IDLE: DownloadSummary = {
  totalBytes: 0,
  doneBytes: 0,
  fraction: 1,
  current: null,
  failed: [],
  next: null,
  blockingDone: true,
  finished: true,
};

function fakeStore(over: {
  summary?: Partial<DownloadSummary>;
  running?: boolean;
  metered?: boolean;
  removeFails?: boolean;
  removeFailed?: string[];
  shellRunning?: boolean;
  installed?: string[];
  checking?: boolean;
  fileAdded?: "adding" | "done" | "nothing" | "wrongFile" | "noRoom" | "failed";
  fromFile?: boolean;
  clears?: boolean;
  clearFails?: "partly" | "refused";
  files?: boolean;
  elsewhere?: boolean;
  stays?: boolean;
  resumes?: boolean;
  waiting?: boolean;
  arrived?: { doneBytes: number; fraction: number };
  free?: number;
  partials?: Record<string, number>;
  repaired?: "ok" | "repairing" | "done" | "noRoom" | "failed";
  chosen?: boolean;
  missing?: boolean;
  folder?: {
    asking?: { path: string; at: number; fits: boolean; needed: number };
    outcome?: MediaFolderOutcome;
    done?: number;
    total?: number;
    cleaning?: boolean;
  };
}) {
  const calls: {
    start: unknown[][];
    cancel: number;
    repair: unknown[];
    file?: unknown[];
    cleared: number;
    folder: unknown[];
    refreshed: number;
  } = {
    start: [],
    folder: [],
    refreshed: 0,
    cleared: 0,
    cancel: 0,
    repair: [],
  };
  const installed = new Set(over.installed ?? []);
  const store = {
    available: true,
    packs: PACKS,
    mediaState: {
      get: () => ({
        freeBytes: over.free ?? 50e9,
        partials: over.partials,
        resumes: over.resumes,
        metered: over.metered === true,
        running: over.shellRunning === true,
        installed: [],
        files: over.files,
        elsewhere: over.elsewhere,
        root: "D:/Games/Marvel Champions Media",
        chosen: over.chosen === true,
        missing: over.missing === true,
      }),
    },
    refresh: async () => void (calls.refreshed += 1),
    folder: over.folder
      ? {
          asking: { get: () => over.folder!.asking ?? null },
          outcome: { get: () => over.folder!.outcome ?? null },
          progress: { get: () => (over.folder!.done === undefined ? null : { total: 100e6, ...over.folder }) },
          pick: async () => void calls.folder.push("pick"),
          useDefault: async () => void calls.folder.push("default"),
          answer: async (move: boolean) => void calls.folder.push(move),
          dismiss: () => void calls.folder.push("keep"),
          cancel: async () => void calls.folder.push("cancel"),
        }
      : null,
    summary: { get: () => ({ ...IDLE, ...over.summary }) },
    running: { get: () => over.running === true },
    removing: { get: () => false },
    checking: { get: () => over.checking === true },
    repaired: { get: () => over.repaired ?? null },
    fileAdded: { get: () => over.fileAdded ?? null },
    runFromFile: over.fromFile === true,
    addFromFile: async (...args: unknown[]) => void (calls.file = args),
    repairNow: async () => void calls.repair.push("now"),
    repair: async (lang: unknown) => void calls.repair.push(lang),
    waitingForWifi: { get: () => over.waiting === true },
    arrived: { get: () => ({ ...IDLE, ...over.summary, ...over.arrived }) },
    removeFailed: { get: () => over.removeFailed ?? null },
    plan: { get: () => [] },
    installedNames: { get: () => installed },
    presentNames: { get: () => installed },
    speed: { get: () => null },
    secondsLeft: { get: () => null },
    start: async (...args: unknown[]) => void calls.start.push(args),
    cancel: async () => void (calls.cancel += 1),
    remove: async () => over.removeFails !== true,
    outlivesGame: over.stays === true,
    canRemoveAll: over.clears === true,
    removeAll: async () => ((calls.cleared += 1), over.clearFails ?? "removed"),
  };
  return { store: store as never, calls };
}

const NO_DOOR = { canOpenMediaSetup: () => false, openMediaSetup: vi.fn() };

function rowOf(over: Parameters<typeof fakeStore>[0], doors: unknown = NO_DOOR) {
  const { store, calls } = fakeStore(over);
  const items = new Map<string, SettingsItem>();
  mediaRow({ redraw: vi.fn(), doors } as never, items as never, store);
  const item = items.get("media")!;
  if (item.row.kind !== "media") throw new Error("not a media row");
  return { item, media: item.row.media, calls };
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the media folder (#1827)", () => {
  const ASKED = { path: "E:/Marvel Champions Media", at: -5000, fits: true, needed: 3.2e9 };

  it("shows nothing where the folder can't be chosen", () => {
    expect(rowOf({}).media.folder).toBeNull();
  });

  it("names the folder, and offers the default one only once another is chosen", () => {
    const line = rowOf({ folder: {} }).media.folder!;
    expect(line.path).toBe("D:/Games/Marvel Champions Media");
    expect(line.more).toEqual([]);
    const { item, media, calls } = rowOf({ folder: {}, chosen: true });
    expect(media.folder!.more).toEqual([{ id: "default", label: "Use the default folder" }]);
    item.press["media:folder"]!();
    item.press["media:folder:default"]!();
    expect(calls.folder).toEqual(["pick", "default"]);
    expect(rowOf({ folder: {}, running: true }).media.folder!.disabled).toBe(true);
  });

  it("asks whether to move what is downloaded, and takes no answer from a double press", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const { item, media, calls } = rowOf({ folder: { asking: { ...ASKED, at: 900 } } });
    expect(media.folder).toMatchObject({ label: "Move it", path: "E:/Marvel Champions Media" });
    item.press["media:folder"]!();
    expect(calls.folder).toEqual([]);
    now.mockReturnValue(5000);
    item.press["media:folder"]!();
    item.press["media:folder:leave"]!();
    item.press["media:folder:keep"]!();
    expect(calls.folder).toEqual([true, false, "keep"]);
    now.mockRestore();
  });

  it("turns only Move it off where everything does not fit, and says how much room it takes", () => {
    const { item, media, calls } = rowOf({ folder: { asking: { ...ASKED, fits: false } } });
    expect(media.folder).toMatchObject({ disabled: false, blocked: expect.stringContaining("takes 3.2 GB") });
    item.press["media:folder:leave"]!();
    expect(calls.folder).toEqual([false]);
    expect(rowOf({ folder: { asking: ASKED } }).media.folder!.blocked).toBe("");
  });

  it("shows how far a move is, with Cancel", () => {
    const { item, media, calls } = rowOf({ folder: { done: 25e6 }, shellRunning: true });
    expect(media.progress).toMatchObject({ percent: "25%", fraction: 0.25 });
    expect(media.folder!.disabled).toBe(true);
    item.press["media:cancel"]!();
    // The move's own, which leaves a download that waits for it alone.
    expect(calls.folder).toEqual(["cancel"]);
    expect(calls.cancel).toBe(0);
  });

  it("offers no Cancel before the move has begun, nor while only the old copy is being deleted", () => {
    const begins = rowOf({ folder: { done: 0, total: 0 }, shellRunning: true });
    expect(begins.media.progress).toMatchObject({ percent: "0%", cancelLabel: "" });
    expect(firstStopOf(begins.item, "media")).not.toBe("row:media:cancel");
    const ends = rowOf({ folder: { done: 0, total: 0, cleaning: true }, shellRunning: true }).media.progress!;
    expect(ends).toMatchObject({ percent: "100%", cancelLabel: "" });
    expect(ends.note).toContain("old copy");
  });

  it("says why a folder can't be used, and where files were left", () => {
    const status = (outcome: MediaFolderOutcome) => rowOf({ folder: { outcome } }).media.folder!.status;
    expect(status({ kind: "refused", problem: "noRoom", needed: 3e9 })).toContain("3");
    expect(status({ kind: "changed", left: "C:/old" })).toContain("C:/old");
    expect(status({ kind: "moved", left: null })).toBe("Done. Everything was moved here.");
    expect(status({ kind: "away", left: "E:/old" })).toContain("may still be in E:/old");
    expect(status({ kind: "refused", problem: "other", needed: 0 })).toContain("another");
    expect(status({ kind: "busy" })).toContain("Wait until it is done");
  });

  it("has only the ways out while the folder is missing", () => {
    const over = { folder: {}, chosen: true, missing: true, clears: true, files: true };
    const { item, media, calls } = rowOf(over, { ...NO_DOOR, canOpenMediaSetup: () => true });
    expect(media.notice).toContain("plug it in");
    expect(media.parts).toEqual([]);
    expect([media.file, media.repair, media.restart, media.clear]).toEqual([null, null, null, null]);
    expect(media.folder!.more!.map((b) => b.id)).toEqual(["pick", "default"]);
    expect(firstStopOf(item, "media")).toBe("row:media:folder");
    item.press["media:folder"]!();
    expect(calls.refreshed).toBe(1);
  });
});

describe("Remove all (#1621)", () => {
  const row = (doors: object, over: Parameters<typeof fakeStore>[0]) => rowOf(over, { ...NO_DOOR, ...doors });

  it("is offered on the desktop once anything is installed", () => {
    expect(rowOf({ clears: true, installed: ["music-title"] }).media.clear?.label).toBe("Remove all");
    expect(rowOf({ clears: true }).media.clear).toBeNull();
    // An unfinished download is on disk too.
    expect(rowOf({ clears: true, files: true }).media.clear?.label).toBe("Remove all");
    expect(rowOf({ installed: ["music-title"] }).media.clear).toBeNull();
    expect(rowOf({ clears: true, installed: ["music-title"], running: true }).media.clear?.disabled).toBe(true);
  });

  it("is offered while a folder used before has files, also with the one in use away, and says it clears those", () => {
    for (const missing of [false, true]) {
      const { item } = rowOf({ clears: true, elsewhere: true, missing }, { ...NO_DOOR });
      expect(item.press["media:clear"]).toBeDefined();
    }
    expect(rowOf({ clears: true, files: true, missing: true }).media.clear).toBeNull();
    const doors = { ...NO_DOOR };
    rowOf({ clears: true, elsewhere: true }, doors).item.press["media:clear"]!();
    expect(rowOf({ clears: true, elsewhere: true }, doors).media.clear?.detail).toBe(
      t("media.settings.clear.askElsewhere"),
    );
    expect(rowOf({ clears: true, elsewhere: true, missing: true }, doors).media.clear?.detail).toBe(
      t("media.settings.clear.askAway"),
    );
  });

  it("names the folders it could not clear, before the one that is missing", () => {
    const left = ["E:/Marvel Champions Media", "F:/Marvel Champions Media"];
    for (const missing of [false, true]) {
      const { notice } = rowOf({ removeFailed: left, missing }).media;
      expect(notice).toContain(left.join(", "));
    }
    expect(rowOf({ removeFailed: [], missing: true }).media.notice).toBe(t("media.settings.folder.missing"));
  });

  it("keeps the parts forgotten when the removal began and a file would not go", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["music"], removed: [] }));
    const now = vi.spyOn(performance, "now").mockReturnValue(0);
    // Still listed: the look at what is left can fail too, and must not decide this.
    const { item } = row({}, { clears: true, clearFails: "partly", installed: ["music-title"] });
    item.press["media:clear"]!();
    now.mockReturnValue(5000);
    item.press["media:clear"]!();
    await Promise.resolve();
    await Promise.resolve();
    expect(readMediaSetup()).toMatchObject({ finished: false, parts: [] });
    now.mockRestore();
  });

  it("puts the parts chosen back when the removal is refused, or the folder in use was away and keeps them", async () => {
    const kept = JSON.stringify({ finished: true, parts: ["music"], removed: ["art"] });
    for (const over of [
      { clearFails: "refused", files: true },
      { clearFails: "partly", elsewhere: true, missing: true },
    ] as const) {
      localStorage.setItem(MEDIA_SETUP_KEY, kept);
      const now = vi.spyOn(performance, "now").mockReturnValue(0);
      const { item } = row({}, { clears: true, ...over });
      item.press["media:clear"]!();
      now.mockReturnValue(5000);
      item.press["media:clear"]!();
      expect(readMediaSetup().finished).toBe(false);
      await Promise.resolve();
      await Promise.resolve();
      expect(localStorage.getItem(MEDIA_SETUP_KEY)).toBe(kept);
      now.mockRestore();
    }
  });

  it("asks first, then removes everything and forgets the parts chosen", () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["music"], removed: ["art"] }));
    const over = { clears: true, installed: ["music-title"] };
    const { store, calls } = fakeStore(over);
    const host = { redraw: vi.fn(), doors: { ...NO_DOOR } };
    const now = vi.spyOn(performance, "now").mockReturnValue(0);
    const draw = () => {
      const items = new Map<string, SettingsItem>();
      mediaRow(host as never, items as never, store);
      const item = items.get("media")!;
      return { press: item.press, clear: item.row.kind === "media" ? item.row.media.clear : null };
    };
    draw().press["media:clear"]!();
    expect(calls.cleared).toBe(0);
    expect(draw().clear).toMatchObject({ label: "Yes, remove all", link: "Keep them" });
    draw().press["media:clear:link"]!();
    expect(draw().clear?.label).toBe("Remove all");
    draw().press["media:clear"]!();
    // A double press is not an answer.
    draw().press["media:clear"]!();
    expect(calls.cleared).toBe(0);
    now.mockReturnValue(5000);
    draw().press["media:clear"]!();
    expect(calls.cleared).toBe(1);
    now.mockRestore();
    expect(readMediaSetup()).toMatchObject({ finished: false, playNow: false, parts: [], removed: [] });
    // Another visit to Settings starts from the plain button.
    expect(row({}, over).media.clear?.label).toBe("Remove all");
  });
});

describe("the Settings media row", () => {
  it("says that a download carries on with the game closed, where it does", () => {
    expect(rowOf({ running: true, stays: true }).media.progress?.note).toContain("You can close the game");
    expect(rowOf({ running: true }).media.progress?.note).toBe("");
  });

  it("says that a download carries on with the game in the background on iOS, but not one read from a file", () => {
    expect(rowOf({ running: true, resumes: true }).media.progress?.note).toBe(t("media.settings.resumes"));
    expect(rowOf({ running: true, resumes: true, fromFile: true }).media.progress?.note).toBe("");
  });

  it("counts what an unfinished download has on disk as room it has already", () => {
    const disabled = (partials?: Record<string, number>) =>
      rowOf({ free: 150e6, ...(partials ? { partials } : {}) }).media.parts.find((p) => p.id === "music")?.download
        ?.disabled;
    expect(disabled()).toBe(true);
    expect(disabled({ aa: 60e6 })).toBe(false);
  });

  it("is hidden when the build carries its cards, art and music", () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    vi.stubGlobal("__ART_BUNDLED__", true);
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    vi.stubGlobal("__CARD_LANGS__", "en");
    const items = new Map<string, SettingsItem>();
    mediaRow({ redraw: vi.fn(), doors: NO_DOOR } as never, items as never, fakeStore({}).store);
    expect(items.has("media")).toBe(false);
  });

  it("lists only the parts the build does not carry", () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    vi.stubGlobal("__CARD_LANGS__", "en");
    expect(rowOf({}).media.parts.map((p) => p.id)).toEqual(["music"]);
    vi.stubGlobal("__MEDIA_BUNDLED__", false);
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    const ids = rowOf({}).media.parts.map((p) => p.id);
    expect(ids).toContain("cards");
    expect(ids).not.toContain("music");
  });

  it("is not there without a store (the web)", () => {
    const items = new Map<string, SettingsItem>();
    mediaRow({ redraw: vi.fn(), doors: NO_DOOR } as never, items as never, null);
    expect(items.size).toBe(0);
  });

  it("offers Download per missing part, and presses start that part", () => {
    const { item, media, calls } = rowOf({});
    expect(media.parts.map((p) => p.id)).toContain("music");
    expect(media.parts.find((p) => p.id === "music")?.download?.disabled).toBe(false);
    expect(media.parts.find((p) => p.id === "music")?.waitWifi).toBeNull();
    item.press!["media:music:download"]!();
    expect(calls.start[0]).toEqual(["en", new Set(["music"]), { wifiOnly: true, asked: true }]);
    expect(item.press!["media:music:wifi"]).toBeUndefined();
  });

  it("sends Download on mobile data as the player's choice to use it", () => {
    const { item, calls } = rowOf({ metered: true });
    item.press!["media:music:download"]!();
    expect(calls.start[0]).toEqual(["en", new Set(["music"]), { wifiOnly: false, asked: true }]);
  });

  it("records a part downloaded or removed in Settings in the setup record", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"], removed: ["music"] }));
    rowOf({}).item.press!["media:music:download"]!();
    expect(readMediaSetup()).toMatchObject({ parts: ["cards", "music"], removed: [] });
    // A removal that fails is not recorded: the part stays kept current.
    rowOf({ installed: ["music-title"], removeFails: true }).item.press!["media:music:remove"]!();
    await new Promise((r) => setTimeout(r, 0));
    expect(readMediaSetup()).toMatchObject({ parts: ["cards", "music"], removed: [] });
    rowOf({ installed: ["music-title"] }).item.press!["media:music:remove"]!();
    await new Promise((r) => setTimeout(r, 0));
    expect(readMediaSetup()).toMatchObject({ parts: ["cards"], removed: ["music"] });
  });

  it("adds from a file, keeps those parts current from then on, and says a bad file is not the connection", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: [], removed: ["music"] }));
    const { item, media, calls } = rowOf({});
    expect(media.file).toMatchObject({ disabled: false, status: "", link: t("media.settings.file.get") });
    vi.stubGlobal("__MUSIC_BUNDLED__", true);
    item.press!["media:file"]!();
    const [, , takes, onDone] = calls.file as [
      unknown,
      unknown,
      (p: { dir: string }) => boolean,
      (parts: Set<string>) => void,
    ];
    expect([takes({ dir: "music/title" }), takes({ dir: "art/heroes" })]).toEqual([false, true]);
    expect(readMediaSetup()).toMatchObject({ parts: [], removed: ["music"] });
    onDone(new Set(["cards", "music"]));
    expect(readMediaSetup()).toMatchObject({ parts: ["cards", "music"], removed: [] });
    const failed = { failed: [{ name: "music-title", error: "the file ends early" }] };
    const bad = rowOf({ summary: failed, fileAdded: "failed", fromFile: true }).media;
    expect(bad.file?.status).toBe(t("media.settings.file.failed"));
    expect(bad.notice).not.toBe(t("media.splash.failed"));
  });

  it("offers Repair once something is installed, holds everything while it checks, and says what it found", () => {
    expect(rowOf({}).media.repair).toBeNull();
    const { item, media, calls } = rowOf({ installed: ["music-title"] });
    expect(media.repair).toMatchObject({ label: t("media.settings.repair"), disabled: false });
    item.press!["media:repair"]!();
    expect(calls.repair).toEqual(["en"]);
    const checking = rowOf({ installed: ["music-title"], checking: true }).media;
    expect(checking.repair).toMatchObject({ label: t("media.settings.repair.checking"), disabled: true, reason: "" });
    expect(checking.parts.find((p) => p.id === "music")!.remove?.disabled).toBe(true);
    const noticeOf = (over: Parameters<typeof rowOf>[0]) =>
      rowOf({ installed: ["music-title"], ...over }).media.repair!.status;
    expect(noticeOf({ repaired: "ok" })).toBe(t("media.settings.repair.ok"));
    expect(noticeOf({ repaired: "repairing", running: true })).toBe(t("media.settings.repair.found"));
    expect(noticeOf({ repaired: "done" })).toBe(t("media.settings.repair.done"));
    expect(noticeOf({ repaired: "noRoom" })).toBe(t("media.settings.repair.noRoom"));
    const waiting = rowOf({ installed: ["music-title"], repaired: "repairing", metered: true });
    expect(waiting.media.repair!.label).toBe(t("media.splash.mobileNow"));
    waiting.item.press!["media:repair"]!();
    expect(waiting.calls.repair).toEqual(["now"]);
    // The repair's own download stopped: why it stopped comes first.
    const stopped = { failed: [{ name: "music-title", error: "no network" }] };
    expect(noticeOf({ repaired: "repairing", summary: stopped })).toBe(t("media.splash.failed"));
  });

  it("says when a removal left some files, and holds Download and Remove while the shell runs a download of its own", () => {
    expect(rowOf({ installed: ["music-title"], removeFailed: [] }).media.notice).toBe(t("media.settings.removeFailed"));
    const { media } = rowOf({ installed: ["music-title"], shellRunning: true });
    const music = media.parts.find((p) => p.id === "music")!;
    expect(music.remove?.disabled).toBe(true);
  });

  it("asks on mobile data: a Wait for Wi-Fi choice beside Download that starts Wi-Fi only", () => {
    const { item, media, calls } = rowOf({ metered: true });
    expect(media.notice).toContain("mobile data");
    expect(media.parts.find((p) => p.id === "music")?.waitWifi?.disabled).toBe(false);
    item.press!["media:music:wifi"]!();
    expect(calls.start[0]).toEqual(["en", new Set(["music"]), { wifiOnly: true, asked: true }]);
  });

  it("offers Run first launch again only from Title, and a press rewinds the record and opens the flow", () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
    expect(rowOf({}).media.restart).toBeNull();
    expect(rowOf({}, { canOpenMediaSetup: () => false, openMediaSetup: vi.fn() }).media.restart).toBeNull();
    // Like the door: prepare, then (accepted) leave the record rewritten.
    const doors = {
      canOpenMediaSetup: () => true,
      openMediaSetup: vi.fn(async (prepare: () => void) => void prepare()),
    };
    const { item, media } = rowOf({}, doors);
    expect(media.restart).toMatchObject({ label: "Run first launch again", disabled: false });
    item.press!["media:restart"]!();
    expect(readMediaSetup()).toMatchObject({ finished: false, parts: [], whySeen: false });
    expect(doors.openMediaSetup).toHaveBeenCalledTimes(1);
    // A refused hand-over undoes it: the player is the finished one they were.
    const refused = {
      canOpenMediaSetup: () => true,
      openMediaSetup: vi.fn(async (prepare: () => void, undo: () => void) => (prepare(), undo())),
    };
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    rowOf({}, refused).item.press!["media:restart"]!();
    expect(readMediaSetup()).toMatchObject({ finished: true, parts: ["cards", "music"] });
  });

  it("holds Run first launch again while a download runs", () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true }));
    const doors = { canOpenMediaSetup: () => true, openMediaSetup: vi.fn() };
    const { item, media } = rowOf({ running: true, summary: { finished: false, fraction: 0.5 } }, doors);
    expect(media.restart).toMatchObject({ disabled: true });
    expect(media.restart?.reason).toContain("download");
    item.press!["media:restart"]!();
    expect(doors.openMediaSetup).not.toHaveBeenCalled();
    expect(readMediaSetup().finished).toBe(true);
  });

  it("holds Run first launch again while a removal runs, and says so", () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true }));
    const doors = { canOpenMediaSetup: () => true, openMediaSetup: vi.fn() };
    const { store } = fakeStore({});
    (store as never as { removing: { get: () => boolean } }).removing = { get: () => true };
    const items = new Map<string, SettingsItem>();
    mediaRow({ redraw: vi.fn(), doors } as never, items as never, store);
    const item = items.get("media")!;
    if (item.row.kind !== "media") throw new Error("not a media row");
    expect(item.row.media.restart).toMatchObject({ disabled: true });
    expect(item.row.media.restart?.reason).toContain("removal");
    item.press!["media:restart"]!();
    expect(doors.openMediaSetup).not.toHaveBeenCalled();
  });

  it("shows the bar and Cancel while it runs, and Cancel presses the store", () => {
    const { item, media, calls } = rowOf({
      running: true,
      summary: { finished: false, totalBytes: 10, doneBytes: 5, fraction: 0.5 },
    });
    expect(media.progress?.fraction).toBe(0.5);
    expect(media.parts.every((p) => p.download?.disabled !== false)).toBe(true);
    item.press!["media:cancel"]!();
    expect(calls.cancel).toBe(1);
  });

  it("offers Cancel while it waits for Wi-Fi, beside what is in already", () => {
    const failed = [{ name: "music-title", error: "metered" }];
    const arrived = { doneBytes: 67e6, fraction: 0.67 };
    const over = { waiting: true, resumes: true, arrived, summary: { failed, totalBytes: 100e6 } };
    const { media, item, calls } = rowOf(over);
    expect(media.notice).toBe("");
    expect(media.progress).toMatchObject({ fraction: 0.67, note: t("media.splash.waitingWifi") });
    expect(media.parts.find((p) => p.id === "music")?.download?.disabled).toBe(false);
    item.press!["media:cancel"]!();
    expect(calls.cancel).toBe(1);
  });

  it("words a cancel as stopped, a metered stop as waiting, and anything else as a failure", () => {
    const stop = (error: string) => rowOf({ summary: { failed: [{ name: "card-art-core", error }] } }).media.notice;
    expect(stop("cancelled")).toContain("stopped");
    expect(stop("metered")).toContain("Wi-Fi");
    expect(stop("network")).toContain("Check your connection");
  });

  it("fetches a Spanish player's fill-in over Wi-Fi once the English set it stood in for is removed", async () => {
    const packs = [
      pack("card-art-es", "assets/card-art-locales/es/cards"),
      pack("card-art-es-fill", "assets/card-art"),
      pack("card-art-core", "assets/card-art/bundles/cards"),
    ];
    const start = vi.fn(async () => {});
    const storeWith = (installed: string[]) =>
      ({ packs, installedNames: { get: () => new Set(installed) }, plan: { get: () => [] }, start }) as never;
    await refetchCardsAfterRemoval(storeWith(["card-art-es", "card-art-core"]), "es", new Set());
    expect(start).not.toHaveBeenCalled();
    await refetchCardsAfterRemoval(storeWith(["card-art-es"]), "es", new Set());
    expect(start).toHaveBeenCalledWith("es", new Set(["cards"]), { wifiOnly: true, skip: new Set() });
  });

  it("keeps the cards waiting for Wi-Fi out of the refetch's skip, so they stay in the plan it joins", async () => {
    const packs = [
      pack("card-art-es", "assets/card-art-locales/es/cards"),
      pack("card-art-es-fill", "assets/card-art"),
      pack("card-art-core", "assets/card-art/bundles/cards"),
    ];
    const start = vi.fn(async () => {});
    const store = {
      packs,
      installedNames: { get: () => new Set<string>() },
      plan: { get: () => [{ name: "card-art-es" }] },
      start,
    } as never;
    await refetchCardsAfterRemoval(store, "es", new Set(["card-art-es"]));
    expect(start).toHaveBeenCalledWith("es", new Set(["cards"]), { wifiOnly: true, skip: new Set() });
  });

  it("fetches no cards after removing something else when the cards were never downloaded (Not now)", async () => {
    const packs = [pack("card-art-core", "assets/card-art/bundles/cards"), pack("music-title", "music/title")];
    const start = vi.fn(async () => {});
    const store = { packs, installedNames: { get: () => new Set<string>() }, plan: { get: () => [] }, start } as never;
    await refetchCardsAfterRemoval(store, "en", new Set(["card-art-core"]));
    expect(start).not.toHaveBeenCalled();
  });
});

describe("the version 2 pictures' download under Card art style", () => {
  const choice = {
    title: "",
    detail: "",
    row: { kind: "choice", id: "core-art", title: "", detail: "", options: [], selected: "v2", tiles: false },
    press: { "core-art:v2": vi.fn() },
  } as unknown as SettingsItem;
  const offered = (installed: string[]) => {
    const { store, calls } = fakeStore({ installed });
    (store as { packs: unknown }).packs = [...PACKS, pack("card-art-v2", "assets/card-art/bundles/cards-v2", 63e6)];
    const items = new Map([["core-art", choice]]);
    offerV2Art(items as never, store);
    return { item: items.get("core-art")!, calls };
  };

  it("is offered with its size and starts from its button, and the style's own cells still work", () => {
    const { item, calls } = offered(["card-art-core"]);
    expect(item.row.kind === "choice" && item.row.offer?.download?.label).toBe("Download 63 MB");
    expect(Object.keys(item.press)).toEqual(["core-art:v2", "core-art:download", "core-art:download-wifi"]);
    item.press["core-art:download"]!();
    expect(calls.start).toEqual([["en", new Set(["v2Art"]), { wifiOnly: true, asked: true }]]);
  });

  it("has a row under Downloaded media with its style on, or while the pictures are here, and not otherwise", () => {
    const listed = (installed: string[]) => {
      const { store } = fakeStore({ installed: ["card-art-core", "music-title", ...installed] });
      (store as { packs: unknown }).packs = [...PACKS, pack("card-art-v2", "assets/card-art/bundles/cards-v2", 63e6)];
      const items = new Map();
      mediaRow({ redraw: vi.fn(), doors: NO_DOOR } as never, items, store);
      return JSON.stringify([...items.values()]).includes(t("media.parts.v2Art.name"));
    };
    expect(listed([])).toBe(false);
    expect(listed(["card-art-v2"])).toBe(true);
    setCardArtStyle("v2");
    expect(listed([])).toBe(true);
    setCardArtStyle("original");
  });

  it("is not there once they are in", () => {
    expect(offered(["card-art-core", "card-art-v2"]).item).toBe(choice);
  });
});
