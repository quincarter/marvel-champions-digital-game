// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";
import { MEDIA_OFFER_KEYS, mediaOffer, pressMediaOffer } from "./media-offer.js";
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
  } = {},
) {
  const value = <T>(v: T) => ({ get: () => v });
  const start = vi.fn(async () => "started");
  const stopWaiting = vi.fn(async () => {});
  const installed = new Set(over.installed ?? READY);
  const store = {
    available: true,
    packs: PACKS,
    installedNames: value(installed),
    presentNames: value(new Set(over.present ?? installed)),
    running: value(over.running ?? false),
    removing: value(false),
    checking: value(false),
    waitingForWifi: value(over.waiting !== undefined),
    plan: value(over.waiting ?? []),
    mediaState: value({ metered: over.metered ?? false, freeBytes: over.free === undefined ? 1e12 : over.free }),
    start,
    stopWaiting,
  } as unknown as MediaDownloadStore;
  return { store, start, stopWaiting };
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
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true });
    expect(readMediaSetup().parts).toContain("art");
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
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true });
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
    record({ finished: false });
    expect(mediaOffer(storeOf().store, "en")).toBeNull();
    expect(mediaOffer(null, "en")).toBeNull();
  });

  it("asks on mobile data: Download uses it, and Wait for Wi-Fi is not then told that it waits", () => {
    const { store, start } = storeOf({ metered: true });
    expect(keys(store)).toEqual([MEDIA_OFFER_KEYS.download, MEDIA_OFFER_KEYS.wifi]);
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.wifi);
    expect(start).toHaveBeenCalledWith("en", new Set(["art"]), { wifiOnly: true });
    expect(mediaOffer(storeOf({ metered: true, waiting: [ART] }).store, "en")).toBeNull();
    record();
    pressMediaOffer(store, "en", MEDIA_OFFER_KEYS.download);
    expect(start).toHaveBeenLastCalledWith("en", new Set(["art"]), { wifiOnly: false });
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
