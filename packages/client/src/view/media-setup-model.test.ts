import { describe, expect, it } from "vitest";
import {
  bytesLabel,
  defaultParts,
  hasOlderData,
  markWhySeen,
  MEDIA_SETUP_KEY,
  minutesLeft,
  missingCardPacks,
  offeredParts,
  percentLabel,
  readMediaSetup,
  speedLabel,
} from "./media-setup-model.js";

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("media setup record", () => {
  it("is a new install when nothing of the player's is saved, and keeps that answer", () => {
    const s = storage();
    expect(readMediaSetup(s)).toEqual({ updating: false, whySeen: false });
    // The language pick writes settings; a relaunch must not turn the player into an updater.
    s.setItem("mc-settings", "{}");
    expect(readMediaSetup(s)).toEqual({ updating: false, whySeen: false });
  });

  it("is an update when settings or saves were there first", () => {
    const s = storage({ "mc-settings": "{}" });
    expect(hasOlderData(s)).toBe(true);
    expect(readMediaSetup(s)).toEqual({ updating: true, whySeen: false });
    markWhySeen(s);
    expect(JSON.parse(s.getItem(MEDIA_SETUP_KEY)!)).toEqual({ updating: true, whySeen: true });
  });

  it("ignores keys that are not the game's", () => {
    expect(hasOlderData(storage({ other: "1", [MEDIA_SETUP_KEY]: "{}" }))).toBe(false);
    // A fresh boot writes these before the player does anything.
    expect(
      hasOlderData(storage({ "mc-rank-seen": "1", "mc-unlock-splash-seen": "1", "mc-achievements-seen": "[]" })),
    ).toBe(false);
    expect(hasOlderData(storage({ "mc-unlocks": "{}" }))).toBe(true);
  });
});

describe("media setup numbers", () => {
  it("words sizes in the player's decimal mark", () => {
    expect(bytesLabel(684e6, "en")).toBe("684 MB");
    expect(bytesLabel(1.25e9, "en")).toBe("1.3 GB");
    expect(bytesLabel(1.25e9, "es")).toBe("1,3 GB");
    expect(speedLabel(9.8e6, "es")).toBe("9,8 MB/s");
    expect(percentLabel(0.456, "en")).toBe("46%");
    expect(percentLabel(2, "en")).toBe("100%");
  });

  it("says under a minute as null", () => {
    expect(minutesLeft(30)).toBeNull();
    expect(minutesLeft(150)).toBe(3);
  });

  it("offers English alongside only to a non-English player, off by default", () => {
    expect(offeredParts("en")).toEqual(["cards", "music"]);
    expect(offeredParts("es")).toEqual(["cards", "keepEnglish", "music"]);
    expect([...defaultParts("es")]).toEqual(["cards", "music"]);
  });

  it("lists the cards still missing", () => {
    const packs = [
      { name: "card-art-core", dir: "assets/card-art/bundles/core", size: 1, url: "", sha256: "a" },
      { name: "music-x", dir: "music/x", size: 1, url: "", sha256: "b" },
    ];
    expect(missingCardPacks(packs, "en", new Set()).map((p) => p.name)).toEqual(["card-art-core"]);
    expect(missingCardPacks(packs, "en", new Set(["card-art-core"]))).toEqual([]);
  });
});
