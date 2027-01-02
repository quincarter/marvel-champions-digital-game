// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setCardArtStyle } from "../art/art-source.js";
import type { MediaProgress, MediaState, NativeMediaBridge } from "../platform/native-media.js";
import { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { watch } from "../shared/stores/signals.js";
import { MEDIA_OFFER_KEYS, mediaOffer, pressMediaOffer, startPartsDownload } from "./media-offer.js";
import {
  endMediaRestart,
  markPartsAsked,
  MEDIA_SETUP_KEY,
  readMediaSetup,
  restartMediaSetup,
} from "./media-setup-model.js";

const CARDS = { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "a" };
const ART = { name: "art-campaigns", dir: "art/campaigns", size: 251_000_000, url: "", sha256: "B1" };
const MUSIC = { name: "music-title", dir: "music/title", size: 4_000_000, url: "", sha256: "c" };
const PACKS = [CARDS, ART, MUSIC];
const READY = ["card-art-core", "music-title"];

function storeOf(
  over: {
    installed?: string[];
    present?: string[];
    running?: boolean;
    metered?: boolean;
    free?: number | null;
    waiting?: (typeof PACKS)[number][];
    deciding?: boolean;
    missing?: boolean;
  } = {},
) {
  const value = <T>(v: T) => ({ get: () => v });
  const start = vi.fn(async () => "started");
  const stopWaiting = vi.fn(async () => {});
  const refresh = vi.fn(async () => {});
  const installed = new Set(over.installed ?? READY);
  const store = {
    available: true,
    packs: PACKS,
    installedNames: value(installed),
    presentNames: value(new Set(over.present ?? installed)),
    running: value(over.running ?? false),
    starting: value(false),
    deciding: value(over.deciding ?? false),
    stopped: () => [],
    removing: value(false),
    checking: value(false),
    waitingForWifi: value(over.waiting !== undefined),
    plan: value(over.waiting ?? []),
    mediaState: value({
      metered: over.metered ?? false,
      freeBytes: over.free === undefined ? 1e12 : over.free,
      missing: over.missing ?? false,
    }),
    start,
    stopWaiting,
    refresh,
  } as unknown as MediaDownloadStore;
  return { store, start, stopWaiting, refresh };
}

/** The record a build that offered only cards and music left behind. */
const record = (over: object = {}): void =>
  localStorage.setItem(
    MEDIA_SETUP_KEY,
    JSON.stringify({ finished: true, whySeen: true, parts: ["cards", "music"], removed: [], ...over }),
  );

const keys = (store: MediaDownloadStore) => mediaOffer(store, "en")?.buttons.map((b) => b.key) ?? null;

beforeEach(() => {
  localStorage.clear();
  record();
});

describe("a part that came to the game after the player's first launch (#1721)", () => {
  it("is offered with its size, and Download keeps it current from then on", () => {
    const { store, start } = storeOf();
    const offer = mediaOffer(store, "en")!;
    expect(offer.detail).toBe("Hero, scenario and comic art · 251 MB");
    expect(offer.buttons).toEqual([{ key: MEDIA_OFFER_KEYS.download, label: "Download", kind: "primary" }]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true, asked: true });
    expect(readMediaSetup().parts).toContain("art");
  });

  it("gives way to the folder the player chose being missing, also before the first launch's end (#1827)", () => {
    for (const before of [record, () => localStorage.clear()]) {
      before();
      const { store, start, refresh } = storeOf({ missing: true });
      expect(mediaOffer(store, "en")).toMatchObject({ kind: "missing", heading: "MEDIA FOLDER NOT FOUND" });
      expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.look, MEDIA_OFFER_KEYS.folder]);
      pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.look);
      expect(refresh).toHaveBeenCalledOnce();
      // Closed, it is not told again until the game starts again.
      pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
      expect(mediaOffer(store, "en")).toBeNull();
      expect(start).not.toHaveBeenCalled();
    }
  });

  it("is not offered again once the banner is closed, and nothing downloads", () => {
    const { store, start } = storeOf();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(mediaOffer(store, "en")).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });

  it("is the art alone for a record from before the question was kept: the flow always had the music", () => {
    record({ parts: ["cards"] });
    const { store, start } = storeOf({ installed: ["card-art-core"] });
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true, asked: true });
  });

  it("is still offered after a rerun of the first launch that asked for it but never finished", () => {
    restartMediaSetup();
    markPartsAsked(["cards", "art", "music"]);
    endMediaRestart();
    expect(keys(storeOf().store)).toEqual([MEDIA_OFFER_KEYS.download]);
  });

  it("is not offered to a player who removed it, was asked in the flow, or has some of it", () => {
    record({ removed: ["art"] });
    expect(mediaOffer(storeOf().store, "en")).toBeNull();
    record({ asked: ["cards", "art", "music"] });
    expect(mediaOffer(storeOf().store, "en")).toBeNull();
    record();
    expect(mediaOffer(storeOf({ present: [...READY, "art-campaigns"] }).store, "en")).toBeNull();
  });

  it("waits for the first-launch flow, a running download, and room on the device", () => {
    expect(mediaOffer(storeOf({ running: true }).store, "en")).toBeNull();
    expect(mediaOffer(storeOf({ free: 1000 }).store, "en")).toBeNull();
    // The launch may be about to download something by itself.
    expect(mediaOffer(storeOf({ deciding: true }).store, "en")).toBeNull();
    record({ finished: false });
    expect(mediaOffer(storeOf().store, "en")).toBeNull();
    expect(mediaOffer(null, "en")).toBeNull();
  });

  it("asks on mobile data: Download uses it, and Wait for Wi-Fi is not then told that it waits", () => {
    const { store, start } = storeOf({ metered: true });
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.download, MEDIA_OFFER_KEYS.wifi]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.wifi);
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true, asked: true });
    expect(mediaOffer(storeOf({ metered: true, waiting: [ART] }).store, "en")).toBeNull();
    record();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    expect(start).toHaveBeenLastCalledWith("en", new Set(["art"]), { wifiOnly: false, asked: true });
  });
});

describe("an update's changed media that waits for Wi-Fi (#1721)", () => {
  const waiting = { metered: true, present: ["card-art-core", "art-campaigns", "music-title"], waiting: [ART] };

  it("is told with what is left, and can start now", () => {
    record({ parts: ["cards", "art", "music"] });
    const { store, stopWaiting } = storeOf(waiting);
    expect(mediaOffer(store, "en")!.detail).toBe("251 MB still to download");
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.now]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.now);
    expect(stopWaiting).toHaveBeenCalled();
  });

  it("stays closed for those packs, and is told again for a later change", () => {
    record({ parts: ["cards", "art", "music"] });
    const { store } = storeOf(waiting);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(mediaOffer(store, "en")).toBeNull();
    const later = storeOf({ ...waiting, waiting: [{ ...ART, sha256: "d" }] });
    expect(keys(later.store)).toEqual([MEDIA_OFFER_KEYS.now]);
  });

  it("is not told where there is no room for it, as Download now could not work", () => {
    record({ parts: ["cards", "art", "music"] });
    expect(mediaOffer(storeOf({ ...waiting, free: 1000 }).store, "en")).toBeNull();
  });

  it("is told again after the player asked for the same packs on mobile data", () => {
    record({ parts: ["cards", "art", "music"], waitKnown: ["b1", "other"] });
    startPartsDownload(storeOf({ metered: true }).store, "en", new Set(["art"]), false);
    expect(readMediaSetup().waitKnown).toEqual(["other"]);
    expect(keys(storeOf(waiting).store)).toEqual([MEDIA_OFFER_KEYS.now]);
  });

  it("is still told after the player chose to wait for something else", () => {
    record({ parts: ["cards", "art"], waitKnown: ["a"] });
    startPartsDownload(storeOf({ metered: true, waiting: [ART] }).store, "en", new Set(["music"]), true);
    expect(readMediaSetup().waitKnown).toEqual(["a"]);
    expect(keys(storeOf(waiting).store)).toEqual([MEDIA_OFFER_KEYS.now]);
  });

  it("is not told with no network, where Download now could not work (iOS)", () => {
    record({ parts: ["cards", "art", "music"] });
    expect(mediaOffer(storeOf({ ...waiting, metered: false }).store, "en")).toBeNull();
  });

  it("does not answer for a part never asked about when it is closed", () => {
    const { store } = storeOf({ metered: true, waiting: [{ ...MUSIC, sha256: "d", name: "music-new" }] });
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.download, MEDIA_OFFER_KEYS.wifi]);
  });
});

describe("a download started from the banner (#1721)", () => {
  /** The real store over a shell that answers its state late, as the real ones do. */
  function real(over: Partial<MediaState> = {}, installed = PACKS.filter((p) => p !== ART)) {
    let progress: (p: MediaProgress) => void = () => {};
    let finished: () => void = () => {};
    const installs: { names: string[]; wifiOnly?: boolean | undefined }[] = [];
    const shell = { refuses: false };
    const bridge: NativeMediaBridge = {
      state: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return {
          root: "/m",
          installed: installed.map(({ name, sha256, dir }) => ({ name, sha256, dir, bytes: 1, files: [] })),
          running: false,
          freeBytes: 1e12,
          metered: false,
          ...over,
        };
      },
      install: async (packs, options) =>
        void installs.push({ names: packs.map((p) => p.name), wifiOnly: options?.wifiOnly }),
      cancel: async () => {},
      remove: async () => {
        if (shell.refuses) throw new Error("in use");
      },
      // The shells say `finished` at the end of these too.
      check: async () => (finished(), []),
      clear: async () => (finished(), []),
      pick: async () => null,
      urlBase: () => "/",
      onProgress: async (l) => ((progress = l), () => {}),
      onFinished: async (l) => ((finished = l), () => {}),
    };
    const store = new MediaDownloadStore(bridge, PACKS);
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    /** The pack comes in, which the shell says a moment before it says that its run is over. */
    const done = (pack: (typeof PACKS)[number]): void => {
      installed.push(pack);
      progress({ name: pack.name, phase: "done", received: pack.size, total: pack.size });
    };
    const finish = (): void => finished();
    const report = (pack: (typeof PACKS)[number], error: string): void =>
      progress({ name: pack.name, phase: "failed", received: 0, total: pack.size, error });
    /** The pack fails and the shell's run ends; answers once the store has settled that. */
    const fail = async (pack: (typeof PACKS)[number], error: string): Promise<void> => {
      report(pack, error);
      finished();
      await settle();
    };
    return { shell, bridge, store, installs, fail, report, done, finish, settle };
  }

  it("never shows another offer in its place while it starts, for a second press to accept", async () => {
    const { store, installs, fail } = real({ metered: true }, [MUSIC]);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    await fail(CARDS, "metered");
    store.startDeciding()();
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.now]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.now);
    const seen = new Set<string>();
    await vi.waitFor(
      () => {
        for (const key of keys(store) ?? []) seen.add(key);
        expect(installs).toHaveLength(2);
      },
      { interval: 1 },
    );
    expect([...seen]).toEqual([MEDIA_OFFER_KEYS.now]);
    expect(installs[1]).toEqual({ names: ["card-art-core"], wifiOnly: false });
  });

  it("says when it stopped, tries again, and stays closed", async () => {
    const { store, installs, fail } = real();
    await store.refresh();
    store.startDeciding()();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    await vi.waitFor(() => expect(installs).toHaveLength(1));
    await fail(ART, "offline");
    expect(mediaOffer(store, "en")).toMatchObject({ heading: "DOWNLOAD STOPPED", detail: "251 MB still to download" });
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.retry);
    await vi.waitFor(() => expect(installs).toHaveLength(2));
    await fail(ART, "offline");
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(mediaOffer(store, "en")).toBeNull();
  });

  /** The banner's art download, up to the shell taking it. */
  async function pressed(over: Partial<MediaState> = {}) {
    record();
    const shell = real(over);
    await shell.store.refresh();
    shell.store.startDeciding()();
    pressMediaOffer(shell.store, "en", MEDIA_OFFER_KEYS.download);
    await vi.waitFor(() => expect(shell.installs).toHaveLength(1));
    return shell;
  }

  it("never reads as stopped while a download that came in is still being wound up", async () => {
    const { store, done, finish, settle } = await pressed();
    done(ART);
    expect(mediaOffer(store, "en")).toBeNull();
    finish();
    const told: unknown[] = [];
    const stop = watch(
      () => mediaOffer(store, "en"),
      () => void told.push(mediaOffer(store, "en")),
    );
    await settle();
    stop();
    expect(told.filter(Boolean)).toEqual([]);
  });

  it("forgets a stopped download once the player removes something of that part, or cancels it", async () => {
    const stopped = await pressed();
    await stopped.fail(ART, "offline");
    expect(keys(stopped.store)).toEqual([MEDIA_OFFER_KEYS.retry]);
    await stopped.store.remove(["music-title"]);
    expect(keys(stopped.store)).toEqual([MEDIA_OFFER_KEYS.retry]);
    await stopped.store.remove(["art-campaigns"]);
    expect(mediaOffer(stopped.store, "en")).toBeNull();
    const cancelled = await pressed();
    await cancelled.store.cancel();
    await cancelled.fail(ART, "offline");
    expect(mediaOffer(cancelled.store, "en")).toBeNull();
  });

  it("stays gone once closed or once everything is removed, whatever else the shell finishes", async () => {
    const closed = await pressed();
    await closed.fail(ART, "offline");
    pressMediaOffer(closed.store, "en", MEDIA_OFFER_KEYS.close);
    await closed.store.repair("en");
    await closed.settle();
    expect(closed.store.stopped("en")).toEqual([]);
    const wiped = await pressed();
    await wiped.fail(ART, "offline");
    expect(await wiped.store.removeAll()).toBe("removed");
    await wiped.settle();
    expect(wiped.store.stopped("en")).toEqual([]);
  });

  it("is still told after a language change whose own download of it fails too, but never for the old cards", async () => {
    const { store, fail } = await pressed();
    await fail(ART, "offline");
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.retry]);
    // As the catch-up for the new language does.
    void store.start("es", new Set(["cards", "art"]), { wifiOnly: true });
    await vi.waitFor(() => expect(store.running.get()).toBe(true));
    await fail(ART, "offline");
    expect(store.stopped("es")).toEqual([ART]);

    const cards = real({}, [MUSIC, ART]);
    await cards.store.start("en", new Set(["cards"]), { asked: true });
    await cards.fail(CARDS, "offline");
    expect(cards.store.stopped("en")).toEqual([CARDS]);
    expect(cards.store.stopped("es")).toEqual([]);
  });

  it("is still told when a language change stops it to start it again", async () => {
    const { store, installs, fail } = await pressed();
    // As the language watch does.
    await store.cancel({ goesOn: true });
    await fail(ART, "cancelled");
    expect(store.stopped("es")).toEqual([]);
    await store.start("es", new Set(["cards", "art"]), { wifiOnly: true });
    expect(installs).toHaveLength(2);
    await fail(ART, "offline");
    expect(store.stopped("es")).toEqual([ART]);
  });

  it("keeps to Wi-Fi after a file that could not be read, and forgets a part a first-launch rerun leaves off", async () => {
    const { store, installs, fail } = await pressed();
    await fail(ART, "offline");
    await store.start("en", new Set(["art"]), { only: new Set(["art-campaigns"]), fromFile: true });
    await fail(ART, "damaged");
    await store.retryStopped("en");
    expect(installs.at(-1)).toEqual({ names: ["art-campaigns"], wifiOnly: true });
    await fail(ART, "offline");
    expect(store.stopped("en")).toEqual([ART]);
    await store.start("en", new Set(["cards"]), { replace: true, asked: true });
    expect(store.stopped("en")).toEqual([]);
  });

  it("tries again only what it told of, not the rest of the part", async () => {
    const { store, installs, fail } = real({}, [MUSIC]);
    await store.start("en", new Set(["cards", "art"]), { only: new Set(["art-campaigns"]), asked: true });
    await fail(ART, "offline");
    await store.start("en", new Set(["cards"]));
    await fail(CARDS, "offline");
    await store.retryStopped("en");
    expect(installs.at(-1)!.names).toEqual(["art-campaigns"]);
  });

  it("is over once the English set covers the Spanish cards' own English ones", async () => {
    const installed = [MUSIC];
    const { bridge, fail } = real({}, installed);
    const spanish = { ...CARDS, name: "card-art-es", dir: "assets/card-art-locales/es/bundles", sha256: "e1" };
    const fill = { ...CARDS, name: "card-art-es-fill", dir: "assets/card-art-locales/es/fill", sha256: "e2" };
    const store = new MediaDownloadStore(bridge, [...PACKS, spanish, fill]);
    installed.push(spanish);
    await store.start("es", new Set(["cards"]), { asked: true });
    await fail(fill, "offline");
    expect(store.stopped("es")).toEqual([fill]);
    installed.push(CARDS);
    await store.refresh();
    expect(store.stopped("es")).toEqual([]);
  });

  it("is told of each of two downloads, and forgotten only for the part removed", async () => {
    const { store, installs, fail } = real({}, [CARDS]);
    await store.start("en", new Set(["art"]), { wifiOnly: true, asked: true });
    await store.start("en", new Set(["music"]), { wifiOnly: true, asked: true });
    await fail(ART, "offline");
    await vi.waitFor(() => expect(installs.at(-1)!.names).toEqual(["music-title"]));
    await fail(MUSIC, "offline");
    expect(store.stopped("en")).toEqual([ART, MUSIC]);
    await store.remove(["music-title"]);
    expect(store.stopped("en")).toEqual([ART]);
  });

  it("is told although a repair or a catch-up joined its wait for Wi-Fi", async () => {
    const { store, installs, fail } = real({ metered: true }, [MUSIC]);
    await store.start("en", new Set(["art"]), { wifiOnly: true, asked: true });
    await fail(ART, "metered");
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    expect(installs.at(-1)!.names).toEqual(["card-art-core", "art-campaigns"]);
    await fail(CARDS, "offline");
    // The art never reported: it did not come in either. The cards were the game's own idea.
    expect(store.stopped("en")).toEqual([ART]);
  });

  it("tries again what stopped for Wi-Fi beside a failure, once for a double press", async () => {
    const over: Partial<MediaState> = {};
    const { store, installs, fail, report } = real(over, [CARDS]);
    await store.start("en", new Set(["art", "music"]), { wifiOnly: true, asked: true });
    report(ART, "offline");
    await fail(MUSIC, "metered");
    expect(store.stopped("en")).toEqual([ART, MUSIC]);
    void store.retryStopped("en");
    void store.retryStopped("en");
    await vi.waitFor(() => expect(installs).toHaveLength(2));
    expect(installs[1]).toEqual(installs[0]);
    report(ART, "offline");
    await fail(MUSIC, "offline");
    expect(installs).toHaveLength(2);
  });

  it("does not read as stopped when a language change drops its wait for Wi-Fi", async () => {
    const { store, fail } = await pressed();
    await fail(ART, "metered");
    store.cancelWait();
    expect(mediaOffer(store, "en")).toBeNull();
  });

  it("says it stopped although a wait for Wi-Fi took its place in the store", async () => {
    record({ waitKnown: ["a"] });
    const { store, installs, fail } = real({ metered: true }, [MUSIC]);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    await fail(CARDS, "metered");
    store.startDeciding()();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    await vi.waitFor(() => expect(installs).toHaveLength(2));
    await fail(ART, "offline");
    await vi.waitFor(() => expect(installs.at(-1)).toEqual({ names: ["card-art-core"], wifiOnly: true }));
    await fail(CARDS, "metered");
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.retry]);
  });

  it("says so of a wait that ended in a failure once the Wi-Fi was back", async () => {
    const over: Partial<MediaState> = { metered: true };
    const { store, installs, fail } = real(over);
    await store.refresh();
    store.startDeciding()();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.wifi);
    await vi.waitFor(() => expect(installs).toHaveLength(1));
    await fail(ART, "metered");
    Object.assign(over, { metered: false });
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(installs).toHaveLength(2));
    await fail(ART, "offline");
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.retry]);
    // Tried again on mobile data it waits once more, which this press did not choose: the Title says so.
    Object.assign(over, { metered: true });
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.retry);
    await vi.waitFor(() => expect(installs).toHaveLength(3));
    await fail(ART, "metered");
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.now]);
  });

  it("offers nothing until the latest of two decisions on what to download is made", async () => {
    const { store } = real();
    await store.refresh();
    const launch = store.startDeciding();
    const language = store.startDeciding();
    launch();
    expect(mediaOffer(store, "en")).toBeNull();
    language();
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.download]);
  });

  it("says nothing of a download the player did not ask for", async () => {
    const { store, fail } = real();
    await store.refresh();
    store.startDeciding()();
    record({ parts: ["cards", "art", "music"] });
    await store.start("en", new Set(["art"]), { wifiOnly: true });
    await fail(ART, "offline");
    expect(mediaOffer(store, "en")).toBeNull();
  });

  it("says when there is no room, and Try again starts only once there is", async () => {
    const space: Partial<MediaState> = {};
    const { store, installs, fail, settle } = await pressed(space);
    Object.assign(space, { freeBytes: 1000 });
    await fail(ART, "no space left");
    expect(mediaOffer(store, "en")!.detail).toBe("Not enough free space for this.");
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.retry);
    await settle();
    expect(installs).toHaveLength(1);
    Object.assign(space, { freeBytes: 1e12 });
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.retry);
    await vi.waitFor(() => expect(installs).toHaveLength(2));
  });

  it("stays through a removal that fails and another download's Cancel, also into a new language", async () => {
    const { shell, store, fail } = real({}, [CARDS]);
    await store.start("en", new Set(["art"]), { asked: true });
    await fail(ART, "offline");
    shell.refuses = true;
    expect(await store.remove(["art-campaigns"])).toBe(false);
    expect(store.stopped("en")).toEqual([ART]);
    void store.start("en", new Set(["music"]), { asked: true });
    await vi.waitFor(() => expect(store.running.get()).toBe(true));
    await store.cancel();
    await fail(MUSIC, "cancelled");
    expect(store.stopped("en")).toEqual([ART]);
    void store.start("es", new Set(["cards", "art"]), { wifiOnly: true });
    await vi.waitFor(() => expect(store.running.get()).toBe(true));
    await fail(ART, "offline");
    expect(store.stopped("es")).toEqual([ART]);
  });

  it("offers the part that fits when both do not", async () => {
    const { store } = real({ freeBytes: 100_000_000 }, [CARDS]);
    await store.refresh();
    store.startDeciding()();
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"], asked: [] }));
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(readMediaSetup().asked).toEqual(["music"]);
  });
});

describe("the version 2 style pictures", () => {
  const withV2 = (installed: string[]) => {
    const made = storeOf({ installed });
    const V2 = { name: "card-art-v2", dir: "assets/card-art/bundles/cards-v2", size: 63_000_000, url: "", sha256: "v" };
    return { ...made, store: Object.assign(made.store, { packs: [...PACKS, V2] }) as unknown as MediaDownloadStore };
  };
  afterEach(() => setCardArtStyle("original"));

  it("are offered only to a player whose Card art style is on them, after any other part", () => {
    expect(mediaOffer(withV2([...READY, "art-campaigns"]).store, "en")).toBeNull();
    setCardArtStyle("v2");
    expect(mediaOffer(withV2(READY).store, "en")!.detail).toBe("Hero, scenario and comic art · 251 MB");
    const { store, start } = withV2([...READY, "art-campaigns"]);
    expect(mediaOffer(store, "en")!.detail).toBe("Version 2 card art · 63 MB");
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    expect(start).toHaveBeenCalledWith("en", new Set(["v2Art"]), { wifiOnly: true, asked: true });
  });

  it("are not offered again once the banner is closed", () => {
    setCardArtStyle("v2");
    const { store } = withV2([...READY, "art-campaigns"]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.close);
    expect(mediaOffer(store, "en")).toBeNull();
  });
});
