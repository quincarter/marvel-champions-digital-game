// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PackManifest } from "@mc/content";
import { packArtFor, releasePackArt, resetPackArt, setPackArt, type PackArtStore } from "../art/pack-art.js";
import { PictureLeases } from "./picture-leases.js";

const manifest = (): PackManifest =>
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
    languages: { base: "en", available: ["en"] },
    files: [
      { path: "cards/en/x.demo.01a.webp", bytes: 1, sha256: "" },
      { path: "cards/en/x.demo.02.webp", bytes: 1, sha256: "" },
    ],
    totalBytes: 2,
    license: "x",
  }) as unknown as PackManifest;

const fakeStore = (): PackArtStore & { revoked: string[] } => {
  const revoked: string[] = [];
  return {
    revoked,
    objectUrl: async (id, path) => `blob:test/${id}/${path}`,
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

describe("PictureLeases for a screen's mounted pictures", () => {
  it("holds a pack scan while it is mounted, gives it back when a later pass no longer draws it, and on dispose", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    const leases = new PictureLeases();
    leases.begin();
    expect(leases.image(art)).toEqual({ src: art.url, retry: art.key });
    leases.end();
    // The cache evicts the texture while the <img> is still mounted: the held URL stays valid.
    releasePackArt(art.key);
    expect(store.revoked).toEqual([]);
    // A redraw whose window no longer reaches the row lets the hold go: now the revoke happens.
    leases.begin();
    leases.end();
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
    leases.dispose();
  });

  it("finishes a pass that never reached end() when the next begins, instead of leaking its holds", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    const leases = new PictureLeases();
    leases.begin();
    leases.image(art);
    // The redraw was cut short: no end(). The next begin() adopts then releases it as usual.
    leases.begin();
    leases.end();
    releasePackArt(art.key);
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
  });

  it("asks the pack art to read a file again when a part's picture fails to load (mc-image-error), and stops on dispose", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    await flush();
    const art = packArtFor("x.demo.01a", "en")!;
    const element = document.createElement("div");
    const leases = new PictureLeases();
    leases.watch(element);
    element.dispatchEvent(new CustomEvent("mc-image-error", { detail: { key: art.key, src: art.url } }));
    // The failed URL was the current one: it is forgotten (revoked) and read from the store afresh.
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.01a.webp"]);
    leases.dispose();
    element.dispatchEvent(new CustomEvent("mc-image-error", { detail: { key: art.key, src: art.url } }));
    expect(store.revoked).toHaveLength(1);
  });
});

describe("a list that repaints part of itself (a scroll near the edge, a picture arriving)", () => {
  it("holds exactly the pictures of the rows drawn by the latest pass: new rows take leases, old rows give theirs back", async () => {
    const store = fakeStore();
    setPackArt([manifest()], store);
    packArtFor("x.demo.01a", "en");
    packArtFor("x.demo.02", "en");
    await flush();
    const first = packArtFor("x.demo.01a", "en")!;
    const second = packArtFor("x.demo.02", "en")!;
    const leases = new PictureLeases();
    // The cache evicts both textures while the rows are mounted.
    const paint = (rows: readonly (typeof first)[]): void => {
      leases.begin();
      for (const row of rows) leases.image(row);
      leases.end();
    };
    paint([first]);
    releasePackArt(first.key);
    releasePackArt(second.key);
    // Only the drawn row's URL is held: the other revoked at once.
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.02.webp"]);
    // A partial repaint (the rows moved): the new row is leased, the old one is given back.
    packArtFor("x.demo.02", "en");
    await flush();
    const again = packArtFor("x.demo.02", "en")!;
    paint([again]);
    expect(store.revoked).toEqual(["demo/cards/en/x.demo.02.webp", "demo/cards/en/x.demo.01a.webp"]);
    releasePackArt(again.key);
    expect(store.revoked).toHaveLength(2);
    leases.dispose();
    expect(store.revoked).toHaveLength(3);
  });
});
