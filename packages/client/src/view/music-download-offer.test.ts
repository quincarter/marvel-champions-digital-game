// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { musicDownloadOffer, pressMusicDownload, startMusicDownload } from "./music-download-offer.js";
import type { MediaDownloadStore } from "../shared/stores/media-download.store.js";

const PACKS = [
  { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "a" },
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
    plan: value(over.running ? [PACKS[1]] : []),
    summary: value({ fraction: 0.9, failed: over.failed ?? [] }),
    parts: value(over.music ? [{ part: "music", bytes: 4_000_000, packs: 1, packsDone: 0, ...over.music }] : []),
    mediaState: value({ metered: over.metered ?? false, freeBytes: over.free ?? 1e12, partials: over.partials }),
    start,
  } as unknown as MediaDownloadStore;
  return { store, start };
}

beforeEach(() => localStorage.clear());

describe("the Music player's download offer", () => {
  it("is not there on the web, in a build that carries its music, or once the music is in", () => {
    expect(musicDownloadOffer(null, "en", false)).toBeNull();
    expect(musicDownloadOffer(storeOf({}).store, "en", true)).toBeNull();
    expect(musicDownloadOffer(storeOf({ installed: ["card-art-core", "music-title"] }).store, "en", false)).toBeNull();
  });

  it("offers Download with the size, Wi-Fi only off mobile data", () => {
    const { store, start } = storeOf({});
    const offer = musicDownloadOffer(store, "en", false)!;
    expect(offer.download?.label).toMatch(/4/);
    expect(offer.download?.disabled).toBeUndefined();
    expect(offer.wifi).toBeNull();
    startMusicDownload(store, "en", false);
    expect(start).toHaveBeenCalledWith("en", new Set(["music"]), { wifiOnly: true, asked: true });
  });

  it("asks on mobile data: Download uses it, Wait for Wi-Fi does not", () => {
    const { store, start } = storeOf({ metered: true });
    const offer = musicDownloadOffer(store, "en", false)!;
    expect(offer.wifi).not.toBeNull();
    startMusicDownload(store, "en", false);
    startMusicDownload(store, "en", true);
    expect(start.mock.calls).toEqual([
      ["en", new Set(["music"]), { wifiOnly: false, asked: true }],
      ["en", new Set(["music"]), { wifiOnly: true, asked: true }],
    ]);
  });

  it("shows the music's own progress, queued behind the cards first, and says why Download can't start without room", () => {
    const queued = musicDownloadOffer(
      storeOf({ running: true, music: { state: "queued", doneBytes: 0 } }).store,
      "en",
      false,
    )!;
    expect(queued.download).toBeNull();
    expect(queued.progress?.fraction).toBe(0);
    expect(queued.progress?.line).toMatch(/once the cards/);
    const active = musicDownloadOffer(
      storeOf({ running: true, music: { state: "active", doneBytes: 1_000_000 } }).store,
      "en",
      false,
    )!;
    expect(active.progress?.fraction).toBe(0.25);
    expect(active.progress?.line).toContain("25%");
    const full = musicDownloadOffer(storeOf({ free: 1 }).store, "en", false)!;
    expect(full.download?.disabled).toBeTruthy();
    // What an unfinished download left on disk is room it has already.
    const short = { free: 6_000_000 };
    expect(musicDownloadOffer(storeOf(short).store, "en", false)!.download?.disabled).toBeTruthy();
    const begun = musicDownloadOffer(storeOf({ ...short, partials: { b: 3_000_000 } }).store, "en", false)!;
    expect(begun.download?.disabled).toBeFalsy();
  });

  it("says it waits for Wi-Fi after Wait for Wi-Fi, and offers Try again after a failure, but nothing after a cancel", () => {
    const waiting = musicDownloadOffer(
      storeOf({ metered: true, failed: [{ name: "music-title", error: "metered" }] }).store,
      "en",
      false,
    )!;
    expect(waiting.notice).toMatch(/Wi-Fi/);
    expect(waiting.wifi).toBeNull();
    const failed = musicDownloadOffer(
      storeOf({ failed: [{ name: "music-title", error: "HTTP 503" }] }).store,
      "en",
      false,
    )!;
    expect(failed.notice).toMatch(/did not download/);
    expect(failed.download?.label).toBe("Try again");
    const cancelled = musicDownloadOffer(
      storeOf({ failed: [{ name: "music-title", error: "cancelled" }] }).store,
      "en",
      false,
    )!;
    expect(cancelled.notice).toBe("");
  });

  it("starts on mobile data from Download, Wi-Fi only from Wait for Wi-Fi, and ignores other keys", () => {
    const { store, start } = storeOf({ metered: true });
    expect(pressMusicDownload(store, "en", "download")).toBe(true);
    expect(pressMusicDownload(store, "en", "download-wifi")).toBe(true);
    expect(pressMusicDownload(store, "en", "pause")).toBe(false);
    expect(start.mock.calls.map((call) => (call as unknown[])[2])).toEqual([
      { wifiOnly: false, asked: true },
      { wifiOnly: true, asked: true },
    ]);
  });
});
