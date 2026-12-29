import { describe, expect, it } from "vitest";
import {
  duePacks,
  remainingBytes,
  formatBytes,
  installerBytes,
  packLabel,
  readableBox,
  partSizes,
  partOf,
  partProgress,
  planFor,
  secondsLeft,
  smoothedSpeed,
  summarize,
  type PackProgress,
} from "./media-download-model.js";

const pack = (name: string, dir: string, size: number) => ({ name, dir, size, url: "", sha256: "" });
const PACKS = [
  pack("music-title", "music/title", 4),
  pack("card-art-core", "assets/card-art/bundles/cards", 30),
  pack("card-art-es", "assets/card-art-locales/es/bundles/cards", 50),
  pack("card-art-es-fill", "assets/card-art/bundles/cards", 5),
];

describe("download parts", () => {
  it("gives an English player the English cards", () => {
    expect(partOf(PACKS[1]!, "en")).toBe("cards");
    expect(partOf(PACKS[2]!, "en")).toBeNull();
    expect(partOf(PACKS[3]!, "en")).toBeNull();
  });

  it("gives a Spanish player the Spanish cards and their English fill-in, and English as the extra", () => {
    const sizes = partSizes(PACKS, "es");
    expect(sizes.cards.packs.map((p) => p.name)).toEqual(["card-art-es", "card-art-es-fill"]);
    expect(sizes.cards.bytes).toBe(55);
    expect(sizes.keepEnglish.bytes).toBe(30);
    expect(sizes.music.bytes).toBe(4);
  });

  it("downloads the cards first and the music last", () => {
    expect(planFor(PACKS, "es", new Set(["music", "cards"])).map((p) => p.name)).toEqual([
      "card-art-es",
      "card-art-es-fill",
      "music-title",
    ]);
  });

  it("leaves out the English fill-in when the whole English set comes too", () => {
    expect(planFor(PACKS, "es", new Set(["cards", "keepEnglish"])).map((p) => p.name)).toEqual([
      "card-art-es",
      "card-art-core",
    ]);
  });
});

describe("download summary", () => {
  const plan = planFor(PACKS, "en", new Set(["cards", "music"]));

  it("counts a done pack in full and a running one by what arrived", () => {
    const progress = new Map<string, PackProgress>([
      ["card-art-core", { phase: "done", received: 30, total: 30 }],
      ["music-title", { phase: "download", received: 1, total: 4 }],
    ]);
    const s = summarize(plan, progress, "en");
    expect([s.doneBytes, s.totalBytes, s.current, s.blockingDone, s.finished]).toEqual([
      31,
      34,
      "music-title",
      true,
      false,
    ]);
  });

  it("waits for the cards, not the music", () => {
    const s = summarize(plan, new Map([["music-title", { phase: "done", received: 4, total: 4 }]]), "en");
    expect(s.blockingDone).toBe(false);
  });

  it("is finished when every pack is done or failed, and lists the failures", () => {
    const s = summarize(
      plan,
      new Map<string, PackProgress>([
        ["card-art-core", { phase: "done", received: 30, total: 30 }],
        ["music-title", { phase: "failed", received: 0, total: 4, error: "HTTP 500" }],
      ]),
      "en",
    );
    expect(s.finished).toBe(true);
    expect(s.failed).toEqual([{ name: "music-title", error: "HTTP 500" }]);
  });
});

describe("speed and time left", () => {
  it("waits a second for a speed, then smooths it", () => {
    expect(smoothedSpeed(null, null, { at: 0, bytes: 0 })).toBeNull();
    expect(smoothedSpeed(null, { at: 0, bytes: 0 }, { at: 500, bytes: 10 })).toBeNull();
    expect(smoothedSpeed(null, { at: 0, bytes: 0 }, { at: 1000, bytes: 100 })).toBe(100);
    expect(smoothedSpeed(100, { at: 0, bytes: 0 }, { at: 1000, bytes: 200 })).toBeCloseTo(130);
  });

  it("rounds the time left up", () => {
    expect(secondsLeft({ totalBytes: 1000, doneBytes: 0 }, 300)).toBe(4);
    expect(secondsLeft({ totalBytes: 1000, doneBytes: 0 }, null)).toBeNull();
  });
});

describe("labels", () => {
  it("names a card pack's box and a music pack's kind", () => {
    expect(packLabel("card-art-gmw")).toEqual({ kind: "cards", box: "gmw" });
    expect(packLabel("card-art-es")).toEqual({ kind: "cards", box: null });
    expect(packLabel("card-art-es-fill")).toEqual({ kind: "cards", box: null });
    expect(packLabel("card-art-sm")).toEqual({ kind: "cards", box: "sm" });
    expect(packLabel("card-art-promos")).toEqual({ kind: "cards", box: "promos" });
    expect(packLabel("card-art-promo")).toEqual({ kind: "cards", box: "promos" });
    expect(packLabel("card-art-civil-war")).toEqual({ kind: "cards", box: "cw" });
    expect(readableBox("some-box")).toBe("Some box");
    expect(packLabel("music-scenarios")).toEqual({ kind: "music", box: null });
  });

  it("writes sizes in MB and GB", () => {
    expect(formatBytes(684_000_000)).toBe("684 MB");
    expect(formatBytes(1_230_000_000)).toBe("1.2 GB");
  });

  it("sizes what a player's own installer carried: their cards (English under Spanish) and music, no other language or fill-in", () => {
    const packs = [
      { name: "card-art-en", dir: "assets/card-art/core", size: 100 },
      { name: "card-art-es", dir: "assets/card-art-locales/es/core", size: 80 },
      { name: "card-art-es-fill", dir: "assets/card-art", size: 20 },
      { name: "music-title", dir: "music/title", size: 10 },
    ];
    expect(installerBytes(packs, "en")).toBe(110);
    expect(installerBytes(packs, "es")).toBe(190);
  });
});

describe("the art part", () => {
  const packs = [
    { name: "card-art-core", url: "", sha256: "a", dir: "assets/card-art/bundles/cards", size: 10 },
    { name: "art-heroes", url: "", sha256: "b", dir: "art/heroes", size: 20 },
    { name: "music-title", url: "", sha256: "c", dir: "music/title", size: 30 },
  ];

  it("is the same in every language, apart from the built-in title pictures", () => {
    expect(partOf(packs[1]!, "en")).toBe("art");
    expect(partOf(packs[1]!, "es")).toBe("art");
    expect(partOf({ name: "art-title", dir: "art/title" }, "en")).toBeNull();
    expect(packLabel("art-heroes")).toEqual({ kind: "art", box: null });
  });

  it("downloads after the cards and before the music, and the splash does not wait for it", () => {
    const plan = planFor(packs, "en", new Set(["music", "art", "cards"]));
    expect(plan.map((p) => p.name)).toEqual(["card-art-core", "art-heroes", "music-title"]);
    const done = new Map([["card-art-core", { phase: "done" as const, received: 10, total: 10 }]]);
    expect(summarize(plan, done, "en").blockingDone).toBe(true);
    expect(partProgress(plan, done, "en").map((p) => p.part)).toEqual(["cards", "art", "music"]);
    expect(remainingBytes(packs, "en", new Set(["cards"]), new Set(["card-art-core"]))).toMatchObject({ art: 20 });
  });
});

describe("what is left to fetch", () => {
  const packs = [
    pack("card-art-es", "assets/card-art-locales/es", 80),
    pack("card-art-es-fill", "assets/card-art-locales/es/fill", 20),
    pack("card-art-core", "assets/card-art/bundles/core", 100),
  ];
  const left = (picked: ("cards" | "keepEnglish")[], installed: string[] = []) =>
    remainingBytes(packs, "es", new Set(picked), new Set(installed));

  it("counts the fill-in only when the English set is neither picked nor installed", () => {
    expect(left(["cards"])).toMatchObject({ cards: 100, keepEnglish: 100 });
    expect(left(["cards", "keepEnglish"])).toMatchObject({ cards: 80, keepEnglish: 100 });
    expect(left(["cards"], ["card-art-core"])).toMatchObject({ cards: 80, keepEnglish: 0 });
    // So that room is not taken for granted for a fill-in begun earlier and no longer needed.
    const due = duePacks(packs, "es", new Set(["cards"]), new Set(["card-art-core"]));
    expect(due.map((p) => p.name)).toEqual(["card-art-es"]);
  });
});

describe("the version 2 style pictures", () => {
  const V2 = [
    ...PACKS,
    pack("card-art-v2", "assets/card-art/bundles/cards-v2", 60),
    pack("card-art-es-v2", "assets/card-art-locales/es/bundles/cards-v2", 70),
  ];

  it("are a part of their own in the card language, never the cards nor the extra English set", () => {
    expect(partSizes(V2, "en").v2Art.packs.map((p) => p.name)).toEqual(["card-art-v2"]);
    expect(partSizes(V2, "es").v2Art.packs.map((p) => p.name)).toEqual(["card-art-es-v2"]);
    expect(planFor(V2, "en", new Set(["cards"])).map((p) => p.name)).toEqual(["card-art-core"]);
    expect(planFor(V2, "es", new Set(["cards", "keepEnglish"])).map((p) => p.name)).toEqual([
      "card-art-es",
      "card-art-core",
    ]);
  });

  it("have a name of their own while they download, and count for nothing an installer carried", () => {
    expect(packLabel("card-art-v2")).toEqual({ kind: "v2Art", box: null });
    expect(packLabel("card-art-es-v2")).toEqual({ kind: "v2Art", box: null });
    expect(installerBytes(V2, "en")).toBe(installerBytes(PACKS, "en"));
  });
});
