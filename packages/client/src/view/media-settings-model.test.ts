import { describe, expect, it } from "vitest";
import type { MediaPackRequest } from "../platform/native-media.js";
import { mediaSettingsParts, partialBytes, roomShort, stripBox, stripKind } from "./media-settings-model.js";

const pack = (name: string, dir: string, size = 100e6): MediaPackRequest => ({
  name,
  dir,
  size,
  url: `https://example.test/${name}`,
  sha256: name,
});

const PACKS = [
  pack("card-art-core", "assets/card-art/core"),
  pack("card-art-es", "assets/card-art-locales/es"),
  pack("music-a", "music/a", 50e6),
];

describe("mediaSettingsParts", () => {
  it("lists the cards and the music for English", () => {
    const parts = mediaSettingsParts(PACKS, "en", new Set(["card-art-core"]));
    expect(parts.map((p) => [p.part, p.state])).toEqual([
      ["cards", "installed"],
      ["music", "missing"],
    ]);
    expect(parts[1]!.missingBytes).toBe(50e6);
  });

  it("adds the English cards beside Spanish and keeps the language's own cards in use", () => {
    const parts = mediaSettingsParts(PACKS, "es", new Set(), new Set(["card-art-es"]));
    expect(parts.map((p) => p.part)).toEqual(["cards", "keepEnglish", "music"]);
    expect(parts[0]).toMatchObject({ inUse: true, downloading: true, packs: ["card-art-es"] });
    expect(parts[1]).toMatchObject({ inUse: false, downloading: false, packs: ["card-art-core"] });
  });

  it("lists another language's installed cards as a row to remove, never the language in use", () => {
    const parts = mediaSettingsParts(PACKS, "en", new Set(["card-art-core", "card-art-es"]));
    expect(parts.map((p) => p.part)).toEqual(["cards", "music", "otherCards"]);
    expect(parts[2]).toMatchObject({ language: "es", installedPacks: ["card-art-es"], inUse: false });
    // Beside Spanish, the English cards are the "keep English" part already, so no second row for them.
    expect(mediaSettingsParts(PACKS, "es", new Set(["card-art-core", "card-art-es"])).map((p) => p.part)).toEqual([
      "cards",
      "keepEnglish",
      "music",
    ]);
    // Nothing installed for another language: no row.
    expect(mediaSettingsParts(PACKS, "en", new Set(["card-art-core"])).map((p) => p.part)).toEqual(["cards", "music"]);
  });

  it("calls a part with some packs installed partial", () => {
    const two = [...PACKS, pack("card-art-more", "assets/card-art/more")];
    const parts = mediaSettingsParts(two, "en", new Set(["card-art-core"]));
    expect(parts[0]).toMatchObject({ state: "partial", missingBytes: 100e6 });
  });
});

describe("the strip's words", () => {
  it("names music once the cards are in, and the pack in hand when known", () => {
    expect(stripKind({ current: null, next: null, blockingDone: false })).toBe("cards");
    expect(stripKind({ current: null, next: null, blockingDone: true })).toBe("music");
    expect(stripKind({ current: "music-a", next: "music-a", blockingDone: false })).toBe("music");
    // The connection dropped, so none is in hand: the one being tried again says what it is.
    expect(stripKind({ current: null, next: "card-art-v2", blockingDone: true })).toBe("v2Art");
    expect(stripBox("card-art-core")).toBe("core");
    expect(stripBox("card-art-es")).toBeNull();
    expect(stripBox(null)).toBeNull();
  });
});

describe("roomShort", () => {
  it("needs about twice the download, and a free space of 0 is short", () => {
    expect(roomShort(100, 250)).toBe(false);
    expect(roomShort(100, 150)).toBe(true);
    expect(roomShort(100, 0)).toBe(true);
  });

  it("takes off what an unfinished download already has on disk, never more than the pack", () => {
    const packs = [
      { sha256: "AA", size: 100 },
      { sha256: "bb", size: 50 },
    ];
    expect(partialBytes(packs, { partials: { aa: 80, bb: 70, cc: 999 } })).toBe(130);
    expect(partialBytes(packs, {})).toBe(0);
    expect(partialBytes(packs, null)).toBe(0);
    expect(roomShort(150, 180)).toBe(true);
    expect(roomShort(150, 180, 130)).toBe(false);
  });
});

describe("a Spanish player who kept the whole English set", () => {
  it("shows the Spanish cards complete without the English fill-in the English set carries", () => {
    const packs = [
      pack("card-art-core", "assets/card-art/bundles/core"),
      pack("card-art-es", "assets/card-art-locales/es/bundles/cards"),
      pack("card-art-es-fill", "assets/card-art/bundles/cards"),
    ];
    const parts = mediaSettingsParts(packs, "es", new Set(["card-art-core", "card-art-es"]));
    const cards = parts.find((p) => p.part === "cards")!;
    expect(cards.state).toBe("installed");
    expect(cards.packs).toEqual(["card-art-es"]);
    expect(cards.bytes).toBe(packs[1]!.size);
    // Without the English set, the fill-in is part of the Spanish cards.
    expect(mediaSettingsParts(packs, "es", new Set(["card-art-es"])).find((p) => p.part === "cards")!.state).toBe(
      "partial",
    );
  });
  it("lists a pack at an older version as on disk, removable, and partial rather than missing", () => {
    const parts = mediaSettingsParts(PACKS, "en", new Set(), new Set(), new Set(["card-art-core"]));
    const cards = parts.find((p) => p.part === "cards")!;
    expect(cards.installedPacks).toEqual(["card-art-core"]);
    expect(cards.state).not.toBe("missing");
    expect(cards.missingBytes).toBeGreaterThan(0);
  });
});

describe("the version 2 style pictures", () => {
  const V2 = [
    ...PACKS,
    pack("card-art-v2", "assets/card-art/bundles/cards-v2"),
    pack("card-art-es-v2", "assets/card-art-locales/es/bundles/cards-v2"),
  ];

  it("have a row of their own that can be removed, in the card language", () => {
    const parts = mediaSettingsParts(V2, "en", new Set(["card-art-core", "card-art-v2"]));
    expect(parts.map((p) => p.part)).toEqual(["cards", "v2Art", "music"]);
    expect(parts[1]).toMatchObject({ state: "installed", inUse: false, installedPacks: ["card-art-v2"] });
  });

  it("have a row of their own beside the other language's cards once the language changes", () => {
    const parts = mediaSettingsParts(V2, "en", new Set(["card-art-core", "card-art-es", "card-art-es-v2"]));
    expect(parts.slice(-2)).toMatchObject([
      { part: "otherCards", language: "es", installedPacks: ["card-art-es"] },
      { part: "otherV2Art", language: "es", installedPacks: ["card-art-es-v2"] },
    ]);
    // Beside Spanish the English cards are "Also keep English cards", which must not take the V2 pictures' name.
    const spanish = mediaSettingsParts(V2, "es", new Set(["card-art-core", "card-art-v2", "card-art-es"]));
    expect(spanish.filter((p) => p.part.startsWith("other"))).toMatchObject([
      { part: "otherV2Art", language: "en", installedPacks: ["card-art-v2"] },
    ]);
  });
});
