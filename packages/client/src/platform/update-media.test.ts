import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaPackRequest } from "./native-media.js";
import type { UpdateMediaStatus } from "../view/steam-update.js";

const platform = vi.hoisted(() => ({ kind: "tauri" }));
const shell = vi.hoisted(() => ({
  invoke: vi.fn(async (_command: string, _args?: unknown): Promise<unknown> => null),
  progress: null as ((event: { payload: { version: string; received: number } }) => void) | null,
}));
const media = vi.hoisted(() => ({ state: null as unknown, packs: [] as unknown[] }));

vi.mock("./platform.js", async (original) => ({ ...(await original<object>()), detectPlatform: () => platform.kind }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: shell.invoke, convertFileSrc: (path: string) => path }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: async (_event: string, listener: (event: { payload: { version: string; received: number } }) => void) => {
    shell.progress = listener;
    return () => (shell.progress = null);
  },
}));
vi.mock("../shared/stores/media-download.store.js", () => ({
  PART_GROUPS: ["card-art", "card-art-es", "card-art-v2", "card-art-es-v2", "art", "music"],
  mediaDownload: () => ({
    available: true,
    refresh: async () => {},
    mediaState: { get: () => media.state },
    packs: media.packs,
  }),
}));

const { fetchUpdateMedia, resetUpdateMediaForTests, updateMediaStatus } = await import("./update-media.js");
const { fetchMediaOf, updateMediaPlan } = await import("./update-media-fetch.js");
const { MEDIA_SETUP_KEY } = await import("../view/media-setup-model.js");

const sha = (digit: string): string => digit.repeat(64);
const bundle = (name: string, group: string, digit: string) => ({
  name,
  group,
  dir: group === "music" ? "music/scenarios" : "assets/card-art/bundles/cards",
  tag: `${name}-1`,
  file: `${name}.zip`,
  size: 1000,
  sha256: sha(digit),
});
const request = (name: string, group: string, digit: string): MediaPackRequest => {
  const { size, sha256 } = bundle(name, group, digit);
  const dir = group === "card-art-v2" ? "assets/card-art/bundles/cards-v2" : bundle(name, group, digit).dir;
  return { name, url: `https://example.test/${name}.zip`, dir, size, sha256 };
};
const installed = (name: string, digit: string) => ({ name, sha256: sha(digit), dir: "", bytes: 1, files: [] });
const record = { parts: [], removed: [] };
const names = (packs: readonly MediaPackRequest[]) => packs.map((p) => p.name);

beforeEach(() => {
  platform.kind = "tauri";
  shell.invoke.mockReset().mockResolvedValue(null);
  shell.progress = null;
  resetUpdateMediaForTests();
  vi.unstubAllGlobals();
  const kept = new Map([[MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: [], removed: [] })]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    length: 0,
    key: () => null,
  });
  media.packs = [request("card-art-core", "card-art", "1")];
  media.state = { installed: [installed("card-art-core", "1")], freeBytes: 1e12, running: false };
});

describe("the media to fetch before an update", () => {
  const current = [request("card-art-core", "card-art", "1"), request("music-scenarios", "music", "2")];

  it("is what the new version changed or added, of the parts the player has", () => {
    const next = [
      request("card-art-core", "card-art", "3"),
      request("card-art-new", "card-art", "4"),
      request("music-scenarios", "music", "5"),
    ];
    const have = [installed("card-art-core", "1")];
    expect(names(updateMediaPlan(next, current, have, record, "en"))).toEqual(["card-art-core", "card-art-new"]);
    const withMusic = [...have, installed("music-scenarios", "2")];
    expect(names(updateMediaPlan(next, current, withMusic, record, "en"))).toContain("music-scenarios");
    const removed = { parts: [], removed: ["music" as const] };
    expect(names(updateMediaPlan(next, current, withMusic, removed, "en"))).not.toContain("music-scenarios");
  });

  it("has the version 2 pictures only for a player who downloaded them", () => {
    const v2 = (digit: string) => request("card-art-v2", "card-art-v2", digit);
    const have = [installed("card-art-core", "1")];
    const plan = (on: readonly ReturnType<typeof installed>[]) =>
      names(updateMediaPlan([...current, v2("7")], [...current, v2("6")], [...on], record, "en"));
    expect(plan(have)).toEqual([]);
    expect(plan([...have, installed("card-art-v2", "6")])).toEqual(["card-art-v2"]);
  });

  it("leaves a pack this version also wants to its own download, so the two never write one file", () => {
    expect(updateMediaPlan(current, current, [], { parts: ["music"], removed: [] }, "en")).toEqual([]);
  });
});

describe("fetchMediaOf", () => {
  const next = { repo: "quincarter/marvel-champions-content", bundles: [bundle("card-art-core", "card-art", "3")] };
  const answer = (body: unknown, ok = true) => {
    const fetched = vi.fn(async (_url: string) => ({ ok, status: ok ? 200 : 404, json: async () => body }));
    vi.stubGlobal("fetch", fetched);
    return fetched;
  };

  it("reads the release's own manifest and reports the shell's download", async () => {
    const fetched = answer(next);
    shell.invoke.mockImplementation(async () => {
      shell.progress?.({ payload: { version: "9.9.8", received: 900 } });
      shell.progress?.({ payload: { version: "9.9.9", received: 400 } });
    });
    const seen: UpdateMediaStatus[] = [];
    await fetchMediaOf("9.9.9", (status) => seen.push(status));
    expect(fetched.mock.calls[0]![0]).toBe(
      "https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/v9.9.9/assets/manifest.json",
    );
    expect(shell.invoke.mock.calls[0]![0]).toBe("media_packs_prefetch");
    expect(seen).toEqual([
      { received: 0, total: 1000 },
      { received: 400, total: 1000 },
    ]);
    expect(shell.progress).toBeNull();
  });

  it("fetches nothing when everything was removed while it read the release", async () => {
    vi.stubGlobal("fetch", async () => {
      localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: false }));
      return { ok: true, status: 200, json: async () => next };
    });
    await fetchMediaOf("9.9.9", () => {});
    expect(shell.invoke).not.toHaveBeenCalled();
  });

  it("fetches nothing without the room, or for a player who has not finished the first launch", async () => {
    answer(next);
    media.state = { installed: [installed("card-art-core", "1")], freeBytes: 1500, running: false };
    await fetchMediaOf("9.9.9", () => {});
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: false }));
    media.state = { installed: [], freeBytes: 1e12, running: false };
    await fetchMediaOf("9.9.9", () => {});
    expect(shell.invoke).not.toHaveBeenCalled();
  });
});

describe("fetchUpdateMedia", () => {
  it("runs once for a version, and a failed one once more when the update is ready", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetched = vi.fn(async () => Promise.reject(new Error("offline")));
    vi.stubGlobal("fetch", fetched);
    vi.useFakeTimers();
    try {
      const ends = async () => {
        expect(updateMediaStatus()).toEqual({ received: 0, total: 0 });
        await vi.waitFor(() => expect(updateMediaStatus()).toBeNull(), { interval: 1000, timeout: 20_000 });
      };
      fetchUpdateMedia("9.9.9");
      await ends();
      expect(fetched).toHaveBeenCalledTimes(3);
      fetchUpdateMedia("9.9.9");
      expect(updateMediaStatus()).toBeNull();
      // Once more when the update is ready: the connection may be back.
      fetchUpdateMedia("9.9.9", true);
      await ends();
      fetchUpdateMedia("9.9.9", true);
      expect(updateMediaStatus()).toBeNull();
      expect(fetched).toHaveBeenCalledTimes(6);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does nothing off the desktop", () => {
    platform.kind = "web";
    fetchUpdateMedia("9.9.9");
    expect(updateMediaStatus()).toBeNull();
  });
});
