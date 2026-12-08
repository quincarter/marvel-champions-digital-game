import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardId, type AnyCard, type PackManifest } from "@mc/content";
import { onArtChange } from "../language-change.js";
import { artFor } from "./art-source.js";
import {
  packArtFor,
  currentPackArt,
  leasePackUrl,
  PackLeases,
  refreshPackArt,
  packArtKey,
  packFileArt,
  packHasPicture,
  packShipsCardImage,
  packPictureFor,
  releasePackArt,
  resetPackArt,
  setPackArt,
  type PackArtStore,
} from "./pack-art.js";

const manifest = (over: Partial<PackManifest> = {}): PackManifest =>
  ({
    schema: 1,
    id: "demo",
    version: "1.2.0",
    kind: "hero",
    name: "Demo",
    authors: [],
    description: "",
    requires: { app: ">=0.1.0", dslFeatures: [], packs: [] },
    contents: { cards: "cards" },
    languages: { base: "en", available: ["en", "es"] },
    files: [
      { path: "cards/en/x.demo.01a.webp", bytes: 1, sha256: "" },
      { path: "cards/en/x.demo.02.webp", bytes: 1, sha256: "" },
      { path: "cards/es/x.demo.02.webp", bytes: 1, sha256: "" },
    ],
    totalBytes: 3,
    license: "x",
    ...over,
  }) as unknown as PackManifest;

const fakeStore = (): PackArtStore & { urls: string[]; revoked: string[] } => {
  const urls: string[] = [];
  const revoked: string[] = [];
  return {
    urls,
    revoked,
    objectUrl: async (id, path) => {
      const url = `blob:test/${id}/${path}`;
      urls.push(url);
      return url;
    },
    revoke: (id, path) => void revoked.push(`${id}/${path ?? "*"}`),
  };
};

const flush = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(200);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  resetPackArt();
  vi.useRealTimers();
});

describe("an installed pack that is not loaded", () => {
  it("still shows its own cover file, and no card picture", async () => {
    const withCover = manifest({
      cover: "cover.webp",
      files: [
        { path: "cover.webp", bytes: 1, sha256: "" },
        { path: "cards/en/x.demo.01a.webp", bytes: 1, sha256: "" },
      ],
    });
    setPackArt([], fakeStore(), [withCover]);
    expect(packFileArt("demo", "cover.webp")).toBeNull();
    await flush();
    expect(packFileArt("demo", "cover.webp")).toEqual({
      key: "art:pack:demo@1.2.0/cover.webp",
      url: "blob:test/demo/cover.webp",
    });
    expect(packFileArt("demo", "cards/en/x.demo.01a.webp")).toBeNull();
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
    // A pack with no cover shows nothing.
    setPackArt([], fakeStore(), [manifest()]);
    expect(packFileArt("demo", "cover.webp")).toBeNull();
  });
});

describe("a pack campaign's story pages (#1227)", () => {
  it("are read ahead from the store, so the reader finds each one on its first ask", async () => {
    const pages = manifest({ files: [{ path: "art/pages/01.webp", bytes: 1, sha256: "" }] });
    const store = fakeStore();
    setPackArt([pages], store, [], new Map(), new Map([["demo", ["art/pages/01.webp", "art/pages/missing.webp"]]]));
    await flush();
    expect(packFileArt("demo", "art/pages/01.webp")).toEqual({
      key: "art:pack:demo@1.2.0/art/pages/01.webp",
      url: "blob:test/demo/art/pages/01.webp",
    });
    expect(packFileArt("demo", "art/pages/missing.webp")).toBeNull();
  });

  it("are not read ahead when the pack lists none", async () => {
    setPackArt([manifest({ files: [{ path: "art/pages/01.webp", bytes: 1, sha256: "" }] })], fakeStore());
    await flush();
    expect(packFileArt("demo", "art/pages/01.webp")).toBeNull();
  });
});

describe("pack card art", () => {
  it("answers null the first time, then the pack's blob URL under a versioned texture key, and announces the arrival", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    const announced = vi.fn();
    const off = onArtChange(announced);
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
    await flush();
    expect(announced).toHaveBeenCalledTimes(1);
    expect(packArtFor("x.demo.01a", "en")).toEqual({
      key: "art:pack:demo@1.2.0/cards/en/x.demo.01a.webp",
      url: "blob:test/demo/cards/en/x.demo.01a.webp",
    });
    off();
  });

  it("reads every picture ahead and asks the store once for each, however often it is drawn", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    for (let i = 0; i < 5; i += 1) packArtFor("x.demo.01a", "en");
    await flush();
    expect(store.urls).toHaveLength(3);
  });

  it("announces nothing when the same packs are set again, or when there are none", async () => {
    const announced = vi.fn();
    const off = onArtChange(announced);
    setPackArt([], undefined);
    await flush();
    expect(announced).not.toHaveBeenCalled();
    setPackArt([manifest()], fakeStore());
    await flush();
    setPackArt([manifest()], fakeStore());
    await flush();
    expect(announced).toHaveBeenCalledTimes(1);
    off();
  });

  it("uses the player's language where the pack has that picture and the base language otherwise", async () => {
    setPackArt([manifest()], fakeStore());
    packArtFor("x.demo.02", "es");
    packArtFor("x.demo.01a", "es");
    await flush();
    expect(packArtFor("x.demo.02", "es")?.key).toBe(packArtKey("demo", "1.2.0", "cards/es/x.demo.02.webp"));
    expect(packArtFor("x.demo.01a", "es")?.key).toBe(packArtKey("demo", "1.2.0", "cards/en/x.demo.01a.webp"));
  });

  it("has no picture for a card the pack ships none for, a base card, or a pack that is not loaded", async () => {
    setPackArt([manifest()], fakeStore());
    await flush();
    expect(packArtFor("x.demo.99", "en")).toBeNull();
    expect(packArtFor("01001", "en")).toBeNull();
    expect(packArtFor("x.other.01", "en")).toBeNull();
    setPackArt([{ ...manifest(), languages: undefined } as unknown as PackManifest], fakeStore());
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
  });

  it("revokes the URL when the texture is evicted and reads it again on the next ask", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    releasePackArt(art.key);
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
    await flush();
    expect(store.urls).toHaveLength(4);
    expect(packArtFor("x.demo.01a", "en")).not.toBeNull();
    releasePackArt("art:some/base/scan.png");
    expect(store.revoked).toHaveLength(1);
  });

  it("defers revoking a leased URL past a texture eviction, and revokes it on the last release", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    const first = leasePackUrl(art.key)!;
    const second = leasePackUrl(art.key)!;
    expect(first.url).toBe(art.url);
    releasePackArt(art.key);
    // The eviction asked for the revoke, but a DOM image still holds the URL: it stays valid and resolved.
    expect(store.revoked).toEqual([]);
    expect(packArtFor("x.demo.01a", "en")?.url).toBe(art.url);
    first.release();
    first.release();
    expect(store.revoked).toEqual([]);
    second.release();
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
  });

  it("revokes nothing at release when no eviction asked, and leases nothing for a base scan or an unread URL", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    expect(leasePackUrl(packArtKey("demo", "1.2.0", "cards/en/x.demo.01a.webp"))).toBeNull();
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    leasePackUrl(art.key)!.release();
    expect(store.revoked).toEqual([]);
    expect(leasePackUrl("art:some/base/scan.png")).toBeNull();
  });

  it("PackLeases holds the URLs of one pass until the next pass is mounted", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    const leases = new PackLeases();
    leases.begin();
    expect(leases.image(art)).toEqual({ src: art.url, retry: art.key });
    expect(leases.image(null)).toEqual({ src: null });
    expect(leases.image({ key: "art:base/1.png", url: "/1.png" })).toEqual({ src: "/1.png" });
    leases.end();
    releasePackArt(art.key);
    expect(store.revoked).toEqual([]);
    // A redraw takes its own lease before the old pass lets go.
    leases.begin();
    leases.image(art);
    leases.end();
    expect(store.revoked).toEqual([]);
    leases.dispose();
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
  });

  it("refreshPackArt forgets a failed current URL and reads the file again, announcing the new one", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    refreshPackArt(art.key, art.url);
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
    await flush();
    const fresh = packArtFor("x.demo.01a", "en")!;
    // Read from the store again (the fake store's URLs are stable per file).
    expect(store.urls.filter((url) => url === art.url).length).toBeGreaterThan(1);
    // A failure of a URL that is no longer the current one leaves the current one alone.
    refreshPackArt(art.key, "blob:stale");
    expect(packArtFor("x.demo.01a", "en")?.url).toBe(fresh.url);
    refreshPackArt("art:pack:nope@1/x.webp", undefined);
  });

  it("keeps a new version's pictures apart from the old version's", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    setPackArt([manifest({ version: "1.3.0" })], store);
    expect(packArtFor("x.demo.01a", "en")).toBeNull();
    await flush();
    expect(packArtFor("x.demo.01a", "en")?.key).toBe("art:pack:demo@1.3.0/cards/en/x.demo.01a.webp");
  });

  it("packHasPicture says whether a pack ships a role's picture, read yet or not, so a scenario tile can fall back (#1215)", async () => {
    const withVillain = manifest({
      kind: "scenario",
      pictures: { villain: { "x.demo.01a": "art/villain.webp" } },
      files: [...manifest().files, { path: "art/villain.webp", bytes: 1, sha256: "" }],
    } as Partial<PackManifest>);
    setPackArt([withVillain], fakeStore());
    // Declared and shipped: true before its URL is read, so the tile waits for it instead of flashing the fallback.
    expect(packPictureFor("villain", "x.demo.01a")).toBeNull();
    expect(packHasPicture("villain", "x.demo.01a")).toBe(true);
    // No villain picture for this card, a role it never declares, or a pack that is not loaded.
    expect(packHasPicture("villain", "x.demo.02")).toBe(false);
    expect(packHasPicture("hero", "x.demo.01a")).toBe(false);
    expect(packHasPicture("villain", "x.other.01a")).toBe(false);
    // Declared but not shipped (a path missing from files) counts as none.
    resetPackArt();
    setPackArt(
      [manifest({ pictures: { villain: { "x.demo.01a": "art/villain.webp" } } } as Partial<PackManifest>)],
      fakeStore(),
    );
    expect(packHasPicture("villain", "x.demo.01a")).toBe(false);
  });

  it("packHasPicture stops vouching for a declared picture whose read finds no file or fails, and announces it (#1215)", async () => {
    const declared = (path: string): PackManifest =>
      manifest({
        kind: "scenario",
        pictures: { villain: { "x.demo.01a": path } },
        files: [...manifest().files, { path, bytes: 1, sha256: "" }],
      } as Partial<PackManifest>);
    const seen = vi.fn();
    const off = onArtChange(seen);
    const missing: PackArtStore = {
      objectUrl: async (_id, path) => (path === "art/villain.webp" ? undefined : `blob:test/${path}`),
      revoke: () => undefined,
    };
    setPackArt([declared("art/villain.webp")], missing);
    expect(packHasPicture("villain", "x.demo.01a")).toBe(true);
    await flush();
    expect(packHasPicture("villain", "x.demo.01a")).toBe(false);
    expect(seen).toHaveBeenCalled();

    resetPackArt();
    const failing: PackArtStore = {
      objectUrl: async (_id, path) => {
        if (path === "art/broken.webp") throw new Error("read failed");
        return `blob:test/${path}`;
      },
      revoke: () => undefined,
    };
    setPackArt([declared("art/broken.webp")], failing);
    await flush();
    expect(packHasPicture("villain", "x.demo.01a")).toBe(false);
    // Asking again does not re-read a known-failed file and announces nothing, so a redraw cannot loop on it.
    seen.mockClear();
    expect(packPictureFor("villain", "x.demo.01a")).toBeNull();
    await flush();
    expect(seen).not.toHaveBeenCalled();
    // The next setPackArt reads it again: once the store answers, the picture is vouched for and shown again.
    failing.objectUrl = async (_id, path) => `blob:test/${path}`;
    setPackArt([declared("art/broken.webp")], failing);
    await flush();
    expect(packHasPicture("villain", "x.demo.01a")).toBe(true);
    expect(packPictureFor("villain", "x.demo.01a")?.url).toBe("blob:test/art/broken.webp");
    off();
  });

  it("reads a failed role picture again on its own after a delay, so a recovered store shows it (#1215)", async () => {
    let fail = true;
    const flaky: PackArtStore = {
      objectUrl: async (_id, path) => {
        if (fail && path === "art/hero.webp") throw new Error("read failed");
        return `blob:test/${path}`;
      },
      revoke: () => undefined,
    };
    setPackArt(
      [
        manifest({
          pictures: { hero: { "x.demo.01a": "art/hero.webp" } },
          files: [...manifest().files, { path: "art/hero.webp", bytes: 1, sha256: "" }],
        } as Partial<PackManifest>),
      ],
      flaky,
    );
    await flush();
    expect(packHasPicture("hero", "x.demo.01a")).toBe(false);
    fail = false;
    await vi.advanceTimersByTimeAsync(2_500);
    expect(packHasPicture("hero", "x.demo.01a")).toBe(true);
    expect(packPictureFor("hero", "x.demo.01a")?.url).toBe("blob:test/art/hero.webp");
  });

  it("keeps re-reading a failed role picture after the first retries, across a pack refresh mid-read (#1215)", async () => {
    let fail = true;
    let release: (() => void) | undefined;
    const flaky: PackArtStore = {
      objectUrl: (_id, path) =>
        path !== "art/hero.webp"
          ? Promise.resolve(`blob:test/${path}`)
          : new Promise<string>((resolve, reject) => {
              const settle = (): void => (fail ? reject(new Error("read failed")) : resolve(`blob:test/${path}`));
              if (release === undefined) release = settle;
              else settle();
            }),
      revoke: () => undefined,
    };
    const heroPack = (): PackManifest =>
      manifest({
        pictures: { hero: { "x.demo.01a": "art/hero.webp" } },
        files: [...manifest().files, { path: "art/hero.webp", bytes: 1, sha256: "" }],
      } as Partial<PackManifest>);
    setPackArt([heroPack()], flaky);
    // The pack list is refreshed while the first read is out; that read then fails.
    setPackArt([heroPack()], flaky);
    release!();
    await flush();
    expect(packHasPicture("hero", "x.demo.01a")).toBe(false);
    // Past the 2 s, 10 s and 60 s retries, still failing; then the store recovers and the next minute's read shows it.
    await vi.advanceTimersByTimeAsync(80_000);
    expect(packHasPicture("hero", "x.demo.01a")).toBe(false);
    fail = false;
    await vi.advanceTimersByTimeAsync(61_000);
    expect(packPictureFor("hero", "x.demo.01a")?.url).toBe("blob:test/art/hero.webp");
  });

  it("reads a card scan or a pack file again on the next ask after a failed read (#1215)", async () => {
    let fail = true;
    const flaky: PackArtStore = {
      objectUrl: async (_id, path) => {
        if (fail) throw new Error("read failed");
        return `blob:test/${path}`;
      },
      revoke: () => undefined,
    };
    const withCover = manifest({ files: [...manifest().files, { path: "cover.webp", bytes: 1, sha256: "" }] });
    setPackArt([withCover], flaky);
    expect(packArtFor("x.demo.02", "en")).toBeNull();
    expect(packFileArt("demo", "cover.webp")).toBeNull();
    await flush();
    fail = false;
    expect(packArtFor("x.demo.02", "en")).toBeNull();
    expect(packFileArt("demo", "cover.webp")).toBeNull();
    await flush();
    expect(packArtFor("x.demo.02", "en")?.url).toBe("blob:test/cards/en/x.demo.02.webp");
    expect(packFileArt("demo", "cover.webp")?.url).toBe("blob:test/cover.webp");
  });

  it("is what artFor answers for a custom card, and leaves base cards on their scans", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    const custom = { id: cardId("x.demo.02"), type: "event" } as unknown as AnyCard;
    expect(artFor(custom, { kind: "front" })).toBeNull();
    await flush();
    expect(artFor(custom, { kind: "front" })?.url).toBe("blob:test/demo/cards/en/x.demo.02.webp");
    const base = { id: cardId("01001"), type: "event", art: "01001", images: { front: "/bundles/cards/01001.png" } };
    expect(artFor(base as unknown as AnyCard, { kind: "front" })?.url).toMatch(/^\/card-art\//);
  });

  it("answers null for a held pack source once its pack is removed or upgraded, and leaves other art alone", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const held = packArtFor("x.demo.01a", "en")!;
    expect(currentPackArt(held)).toEqual(held);
    setPackArt([manifest({ version: "1.3.0" })], store);
    expect(currentPackArt(held)).toBeNull();
    setPackArt([], store);
    expect(currentPackArt(held)).toBeNull();
    const plain = { key: "art:01001", url: "/card-art/01001.png" };
    expect(currentPackArt(plain)).toBe(plain);
  });

  it("packShipsCardImage stops vouching for a card face whose read fails, and a re-read it asks for brings it back", async () => {
    const seen = vi.fn();
    const off = onArtChange(seen);
    let broken = true;
    const store: PackArtStore = {
      objectUrl: async (_id, path) => {
        if (broken && path === "cards/en/x.demo.01a.webp") throw new Error("read failed");
        return `blob:test/${path}`;
      },
      revoke: () => undefined,
    };
    setPackArt([manifest()], store);
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(true);
    await flush();
    // The failure is announced, and nothing asked after the face since: no re-read runs on its own.
    expect(seen).toHaveBeenCalled();
    const reads = vi.spyOn(store, "objectUrl");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(reads).not.toHaveBeenCalled();
    // A Card art tile asks: not vouched for (it shows the pack's picture), and one spaced re-read is scheduled.
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(false);
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(false);
    broken = false;
    await vi.advanceTimersByTimeAsync(2_100);
    expect(reads).toHaveBeenCalledTimes(1);
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(true);
    expect(packArtFor("x.demo.01a", "en")?.url).toBe("blob:test/cards/en/x.demo.01a.webp");
    // A face the pack does not ship is never vouched for.
    expect(packShipsCardImage("x.demo.09", "en")).toBe(false);
    off();
  });

  it("a re-read is not spent on an ask's read still out: it waits, and a later one lands", async () => {
    let mode: "fail" | "hang" | "ok" = "fail";
    let release: (() => void) | undefined;
    const store: PackArtStore = {
      objectUrl: (_id, path) => {
        if (path !== "cards/en/x.demo.01a.webp" || mode === "ok") return Promise.resolve(`blob:test/${path}`);
        if (mode === "fail") return Promise.reject(new Error("read failed"));
        // A slow read that fails only once let go.
        return new Promise((_resolve, reject) => (release = () => reject(new Error("read failed"))));
      },
      revoke: () => undefined,
    };
    setPackArt([manifest()], store);
    await flush();
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(false); // arms a re-read in 2 s
    mode = "hang";
    expect(packArtFor("x.demo.01a", "en")).toBeNull(); // an ask's read, still out when the timer fires
    await vi.advanceTimersByTimeAsync(2_100);
    release?.();
    mode = "ok";
    await vi.advanceTimersByTimeAsync(10_100);
    expect(packShipsCardImage("x.demo.01a", "en")).toBe(true);
    expect(packArtFor("x.demo.01a", "en")?.url).toBe("blob:test/cards/en/x.demo.01a.webp");
  });
});
