// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { partDownloadOffer, pressPartDownload } from "./part-download-offer.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";

const PACKS = [
  { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "a" },
  { name: "card-art-v2", dir: "assets/card-art/bundles/cards-v2", size: 60_000_000, url: "", sha256: "c" },
  {
    name: "card-art-es-v2",
    dir: "assets/card-art-locales/es/bundles/cards-v2",
    size: 70_000_000,
    url: "",
    sha256: "d",
  },
  { name: "music-title", dir: "music/title", size: 4_000_000, url: "", sha256: "b" },
];

function storeOf(over: {
  installed?: string[];
  running?: boolean;
  metered?: boolean;
  free?: number;
  partials?: Record<string, number>;
  music?: { state: "queued" | "active"; doneBytes: number };
  failed?: { name: string; error: string }[];
  cardsIn?: boolean;
  current?: string;
}) {
  const start = vi.fn(async () => {});
  const value = <T>(v: T) => ({ get: () => v });
  const store = {
    available: true,
    packs: PACKS,
    installedNames: value(new Set(over.installed ?? ["card-art-core"])),
    presentNames: value(new Set(over.installed ?? ["card-art-core"])),
    running: value(over.running ?? false),
    removing: value(false),
    waitingForWifi: value(false),
    plan: value(over.running ? [PACKS[3]] : []),
    summary: value({
      fraction: 0.9,
      failed: over.failed ?? [],
      blockingDone: over.cardsIn ?? false,
      current: over.current ?? null,
    }),
    parts: value(over.music ? [{ part: "music", bytes: 4_000_000, packs: 1, packsDone: 0, ...over.music }] : []),
    mediaState: value({ metered: over.metered ?? false, freeBytes: over.free ?? 1e12, partials: over.partials }),
    start,
  } as unknown as MediaDownloadStore;
  return { store, start };
}

beforeEach(() => localStorage.clear());

describe("the Music player's download offer", () => {
  it("is not there on the web, in a build that carries its music, or once the music is in", () => {
    expect(partDownloadOffer(null, "en", "music", false)).toBeNull();
    expect(partDownloadOffer(storeOf({}).store, "en", "music", true)).toBeNull();
    expect(
      partDownloadOffer(storeOf({ installed: ["card-art-core", "music-title"] }).store, "en", "music", false),
    ).toBeNull();
  });

  it("offers Download with the size, Wi-Fi only off mobile data", () => {
    const { store, start } = storeOf({});
    const offer = partDownloadOffer(store, "en", "music", false)!;
    expect(offer.download?.label).toMatch(/4/);
    expect(offer.download?.disabled).toBeUndefined();
    expect(offer.wifi).toBeNull();
    pressPartDownload(store, "en", "music", "download");
    expect(start).toHaveBeenCalledWith("en", new Set(["music"]), { wifiOnly: true, asked: true });
  });

  it("asks on mobile data: Download uses it, Wait for Wi-Fi does not", () => {
    const { store, start } = storeOf({ metered: true });
    const offer = partDownloadOffer(store, "en", "music", false)!;
    expect(offer.wifi).not.toBeNull();
    pressPartDownload(store, "en", "music", "download");
    pressPartDownload(store, "en", "music", "download-wifi");
    expect(start.mock.calls).toEqual([
      ["en", new Set(["music"]), { wifiOnly: false, asked: true }],
      ["en", new Set(["music"]), { wifiOnly: true, asked: true }],
    ]);
  });

  it("shows the music's own progress, queued behind the cards first, and says why Download can't start without room", () => {
    const queued = partDownloadOffer(
      storeOf({ running: true, music: { state: "queued", doneBytes: 0 } }).store,
      "en",
      "music",
      false,
    )!;
    expect(queued.download?.disabled).toMatch(/once the cards/);
    expect(queued.progress?.fraction).toBe(0);
    expect(queued.progress?.line).toMatch(/once the cards/);
    const asked = partDownloadOffer(
      storeOf({ running: true, cardsIn: true, music: { state: "queued", doneBytes: 0 } }).store,
      "en",
      "music",
      false,
    )!;
    expect(asked.progress?.line).toContain("0%");
    const behindArt = partDownloadOffer(
      storeOf({ running: true, cardsIn: true, current: "art-a", music: { state: "queued", doneBytes: 0 } }).store,
      "en",
      "music",
      false,
    )!;
    expect(behindArt.progress?.line).toMatch(/other downloads/);
    const active = partDownloadOffer(
      storeOf({ running: true, music: { state: "active", doneBytes: 1_000_000 } }).store,
      "en",
      "music",
      false,
    )!;
    expect(active.progress?.fraction).toBe(0.25);
    expect(active.progress?.line).toContain("25%");
    const full = partDownloadOffer(storeOf({ free: 1 }).store, "en", "music", false)!;
    expect(full.download?.disabled).toBeTruthy();
    // What an unfinished download left on disk is room it has already.
    const short = { free: 6_000_000 };
    expect(partDownloadOffer(storeOf(short).store, "en", "music", false)!.download?.disabled).toBeTruthy();
    const begun = partDownloadOffer(storeOf({ ...short, partials: { b: 3_000_000 } }).store, "en", "music", false)!;
    expect(begun.download?.disabled).toBeFalsy();
  });

  it("says it waits for Wi-Fi after Wait for Wi-Fi, and offers Try again after a failure, but nothing after a cancel", () => {
    const waiting = partDownloadOffer(
      storeOf({ metered: true, failed: [{ name: "music-title", error: "metered" }] }).store,
      "en",
      "music",
      false,
    )!;
    expect(waiting.notice).toMatch(/Wi-Fi/);
    expect(waiting.wifi).toBeNull();
    const failed = partDownloadOffer(
      storeOf({ failed: [{ name: "music-title", error: "HTTP 503" }] }).store,
      "en",
      "music",
      false,
    )!;
    expect(failed.notice).toMatch(/did not download/);
    expect(failed.download?.label).toBe("Try again");
    const cancelled = partDownloadOffer(
      storeOf({ failed: [{ name: "music-title", error: "cancelled" }] }).store,
      "en",
      "music",
      false,
    )!;
    expect(cancelled.notice).toBe("");
  });

  it("starts on mobile data from Download, Wi-Fi only from Wait for Wi-Fi, and ignores other keys", () => {
    const { store, start } = storeOf({ metered: true });
    expect(pressPartDownload(store, "en", "music", "download")).toBe(true);
    expect(pressPartDownload(store, "en", "music", "download-wifi")).toBe(true);
    expect(pressPartDownload(store, "en", "music", "pause")).toBe(false);
    expect(start.mock.calls.map((call) => (call as unknown[])[2])).toEqual([
      { wifiOnly: false, asked: true },
      { wifiOnly: true, asked: true },
    ]);
  });
});

describe("the Card art style setting's download offer", () => {
  it("offers the card language's version 2 pictures, by their own size", () => {
    const { store, start } = storeOf({});
    expect(partDownloadOffer(store, "en", "v2Art")!.download?.label).toMatch(/60/);
    expect(partDownloadOffer(store, "es", "v2Art")!.download?.label).toMatch(/70/);
    pressPartDownload(store, "es", "v2Art", "download");
    expect(start).toHaveBeenCalledWith("es", new Set(["v2Art"]), { wifiOnly: true, asked: true });
  });

  it("is gone once they are in, and before the manifest has them", () => {
    expect(partDownloadOffer(storeOf({ installed: ["card-art-core", "card-art-v2"] }).store, "en", "v2Art")).toBeNull();
    const { store } = storeOf({});
    expect(
      partDownloadOffer({ ...store, packs: PACKS.slice(0, 1) } as unknown as MediaDownloadStore, "en", "v2Art"),
    ).toBeNull();
  });
});
