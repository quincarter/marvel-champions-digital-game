import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitleStore } from "./title.store.js";
import { watch } from "./signals.js";
import { announceArtChange } from "../../language-change.js";

const platform = vi.hoisted(() => ({ kind: "web" }));
const store = vi.hoisted(() => ({
  titleSaves: vi.fn(),
  retireSave: vi.fn(async (_id: string) => {}),
}));

vi.mock("../../session.js", () => ({ appSession: () => ({ store }) }));
vi.mock("../../platform/platform.js", () => ({ detectPlatform: () => platform.kind }));
vi.mock("../../platform/live-servers.js", () => ({
  fetchListedRooms: (onRooms: (rooms: unknown[]) => void) => void Promise.resolve().then(() => onRooms([{}, {}])),
}));
vi.mock("../../platform/old-save-notice.js", () => ({ oldSaveNoticeWanted: () => true }));
vi.mock("../../platform/self-update.js", () => ({
  lastUpdateFailed: async () => false,
  readyUpdateVersion: async () => "9.9.9",
  selfUpdateInfo: async () => null,
}));
const media = vi.hoisted(() => ({ status: null as { received: number; total: number } | null, asked: [] as string[] }));
vi.mock("../../platform/update-media.js", () => ({
  fetchUpdateMedia: (version: string) => void media.asked.push(version),
  updateMediaStatus: () => media.status,
}));
vi.mock("../../platform/steam-install.js", () => ({
  onSteamInstallChange: () => () => {},
  steamInstall: async () => null,
}));
vi.mock("../../platform/update-check.js", () => ({
  checkForUpdate: () => updateAnswer.now,
  latestReleaseVersion: async () => null,
}));
vi.mock("../../platform/update-dismissal.js", () => ({
  dismissedUpdateVersion: () => null,
  isUpdateDismissed: () => false,
}));

const updateAnswer = vi.hoisted(() => ({ now: Promise.resolve(null) as Promise<unknown> }));
const mediaStore = vi.hoisted(() => ({ now: null as object | null }));
vi.mock("./media-store-loader.js", () => ({
  mediaStoreNow: () => mediaStore.now,
  loadMediaStore: async () => mediaStore.now,
}));
const offer = vi.hoisted(() => ({ now: null as object | null }));
vi.mock("../../view/media-offer.js", () => ({ mediaOffer: () => offer.now && { ...offer.now } }));

const save = (id: string) => ({ id }) as never;
const tick = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

beforeEach(() => {
  platform.kind = "web";
  store.titleSaves.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("TitleStore", () => {
  it("redraws for a media offer only when what it says changes, not on a download's every step (#1721)", async () => {
    const feeds = new TitleStore(() => true);
    const redraw = vi.fn();
    const stop = watch(() => feeds.read(), redraw);
    offer.now = { heading: "a" };
    feeds.checkMedia();
    await tick();
    feeds.checkMedia();
    await tick();
    expect(redraw).toHaveBeenCalledTimes(1);
    offer.now = null;
    feeds.checkMedia();
    await tick();
    expect(feeds.media).toBeNull();
    expect(redraw).toHaveBeenCalledTimes(2);
    stop();
  });

  it("still says the media folder is missing after the player closed another banner (#1827)", () => {
    const feeds = new TitleStore(() => true);
    feeds.holdMedia();
    offer.now = { kind: "new" };
    feeds.checkMedia();
    expect(feeds.media).toBeNull();
    offer.now = { kind: "missing" };
    feeds.checkMedia();
    expect(feeds.media).toEqual({ kind: "missing" });
    offer.now = null;
  });

  it("offers media once the update check has answered, or is slow to, so no update takes its place (#1721)", async () => {
    vi.useFakeTimers();
    offer.now = { heading: "a" };
    mediaStore.now = {};
    const settle = () => vi.advanceTimersByTimeAsync(0);
    const update = { version: "10.0.0" };
    let answer: (value: unknown) => void = () => {};
    updateAnswer.now = new Promise((resolve) => (answer = resolve));
    const feeds = new TitleStore(() => true);
    feeds.start(() => {});
    await settle();
    expect(feeds.media).toBeNull();
    answer(update);
    await settle();
    expect(feeds.media).toEqual({ heading: "a" });
    expect(feeds.update).toBe(update);

    updateAnswer.now = new Promise(() => {});
    const slow = new TitleStore(() => true);
    slow.start(() => {});
    await vi.advanceTimersByTimeAsync(5000);
    expect(slow.media).toEqual({ heading: "a" });
    updateAnswer.now = Promise.resolve(null);
    mediaStore.now = null;
    offer.now = null;
  });

  it("follows the card art style, which Settings opened over the Title can change", async () => {
    vi.useFakeTimers();
    mediaStore.now = {};
    const feeds = new TitleStore(() => true);
    feeds.start(() => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(feeds.media).toBeNull();
    offer.now = { heading: "a" };
    announceArtChange();
    expect(feeds.media).toEqual({ heading: "a" });
    mediaStore.now = null;
    offer.now = null;
  });

  it("shows no media for the rest of a visit in which a banner was closed (#1721)", () => {
    const feeds = new TitleStore(() => true);
    offer.now = { heading: "a" };
    feeds.checkMedia();
    feeds.holdMedia();
    feeds.checkMedia();
    expect(feeds.media).toBeNull();
    // A download that stops later in the visit is news.
    offer.now = { kind: "failed" };
    feeds.checkMedia();
    expect(feeds.media).toEqual({ kind: "failed" });
    offer.now = { heading: "a" };
    feeds.reset();
    feeds.checkMedia();
    expect(feeds.media).toEqual({ heading: "a" });
    offer.now = null;
  });

  it("redraws a watcher when an answer lands, once for several facts", async () => {
    const feeds = new TitleStore(() => true);
    const redraw = vi.fn();
    const stop = watch(() => feeds.read(), redraw);
    store.titleSaves.mockResolvedValue({ latest: save("a"), games: [save("a"), save("b")], failed: false });
    await feeds.refreshSaves();
    await tick();
    expect(feeds.continuable?.id).toBe("a");
    expect(feeds.games).toHaveLength(2);
    expect(redraw).toHaveBeenCalledTimes(1);
    stop();
  });

  it("uses only the newest saves read", async () => {
    const feeds = new TitleStore(() => true);
    let first: (value: unknown) => void = () => {};
    store.titleSaves
      .mockImplementationOnce(() => new Promise((resolve) => (first = resolve)))
      .mockResolvedValueOnce({ latest: save("new"), games: [save("new")], failed: false });
    const older = feeds.refreshSaves();
    await feeds.refreshSaves();
    first({ latest: save("old"), games: [save("old")], failed: false });
    await older;
    expect(feeds.continuable?.id).toBe("new");
  });

  it("drops an answer that lands after the screen has gone", async () => {
    let live = true;
    const feeds = new TitleStore(() => live);
    store.titleSaves.mockResolvedValue({ latest: save("a"), games: [save("a")], failed: false });
    const read = feeds.refreshSaves();
    live = false;
    await read;
    expect(feeds.continuable).toBeNull();
  });

  it("says the saves are stuck after the wait, and takes it back when they arrive", async () => {
    vi.useFakeTimers();
    const feeds = new TitleStore(() => true);
    let arrive: (value: unknown) => void = () => {};
    store.titleSaves.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    const read = feeds.refreshSaves();
    await vi.advanceTimersByTimeAsync(8001);
    expect(feeds.savesStuck).toBe(true);
    arrive({ latest: null, games: [], failed: false });
    await read;
    expect(feeds.savesStuck).toBe(false);
    // The media offer does not slip under a press meant for Reload (#1721).
    offer.now = { kind: "new" };
    feeds.checkMedia();
    expect(feeds.media).toBeNull();
    offer.now = null;
  });

  it("asks twice about a remove never: busy blocks a second tap, and the question closes on success", async () => {
    const feeds = new TitleStore(() => true);
    store.titleSaves.mockResolvedValue({ latest: null, games: [], failed: false });
    feeds.removing = "a";
    const first = feeds.removeGame("a");
    expect(feeds.removeBusy).toBe(true);
    await feeds.removeGame("a");
    await first;
    expect(store.retireSave).toHaveBeenCalledTimes(1);
    expect(feeds.removing).toBeNull();
    expect(feeds.removeBusy).toBe(false);
  });

  it("keeps a closed ready-update banner closed", async () => {
    const feeds = new TitleStore(() => true);
    feeds.readyDismissed = "9.9.9";
    feeds.checkReady();
    await tick();
    expect(feeds.readyVersion).toBeNull();
  });

  it("asks for the restart only once the new version's media is in", async () => {
    const feeds = new TitleStore(() => true);
    media.status = { received: 1, total: 2 };
    feeds.checkReady();
    await tick();
    expect(media.asked).toContain("9.9.9");
    expect(feeds.readyVersion).toBeNull();
    media.status = null;
    feeds.checkReady();
    await tick();
    expect(feeds.readyVersion).toBe("9.9.9");
  });

  it("polls for a finished update download on a browser timer, only in the desktop app, and stops with the screen", () => {
    vi.useFakeTimers();
    const ends: (() => void)[] = [];
    platform.kind = "web";
    new TitleStore(() => true).start((fn) => ends.push(fn));
    expect(vi.getTimerCount()).toBe(0);
    platform.kind = "tauri";
    new TitleStore(() => true).start((fn) => ends.push(fn));
    expect(vi.getTimerCount()).toBe(1);
    for (const end of ends) end();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts a new visit clean", () => {
    const feeds = new TitleStore(() => true);
    feeds.continuable = save("a");
    feeds.removing = "a";
    feeds.reset();
    expect(feeds.continuable).toBeNull();
    expect(feeds.removing).toBeNull();
    expect(feeds.oldSave).toBe(true);
  });
});
