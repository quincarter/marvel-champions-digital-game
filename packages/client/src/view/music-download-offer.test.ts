// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { musicDownloadOffer, startMusicDownload } from "./music-download-offer.js";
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
  fraction?: number;
}) {
  const start = vi.fn(async () => {});
  const value = <T>(v: T) => ({ get: () => v });
  const store = {
    available: true,
    packs: PACKS,
    installedNames: value(new Set(over.installed ?? ["card-art-core"])),
    running: value(over.running ?? false),
    removing: value(false),
    plan: value(over.running ? [PACKS[1]] : []),
    summary: value({ fraction: over.fraction ?? 0 }),
    mediaState: value({ metered: over.metered ?? false, freeBytes: over.free ?? 1e12 }),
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
    expect(start).toHaveBeenCalledWith("en", new Set(["music"]), { wifiOnly: true });
  });

  it("asks on mobile data: Download uses it, Wait for Wi-Fi does not", () => {
    const { store, start } = storeOf({ metered: true });
    const offer = musicDownloadOffer(store, "en", false)!;
    expect(offer.wifi).not.toBeNull();
    startMusicDownload(store, "en", false);
    startMusicDownload(store, "en", true);
    expect(start.mock.calls).toEqual([
      ["en", new Set(["music"]), { wifiOnly: false }],
      ["en", new Set(["music"]), { wifiOnly: true }],
    ]);
  });

  it("shows the progress while the music downloads, and says why Download can't start without room", () => {
    const running = musicDownloadOffer(storeOf({ running: true, fraction: 0.34 }).store, "en", false)!;
    expect(running.download).toBeNull();
    expect(running.progress?.fraction).toBe(0.34);
    expect(running.progress?.line).toContain("34%");
    const full = musicDownloadOffer(storeOf({ free: 1 }).store, "en", false)!;
    expect(full.download?.disabled).toBeTruthy();
  });
});
