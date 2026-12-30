import { describe, expect, it } from "vitest";
import {
  endMediaRestart,
  endStaleMediaRestart,
  resetMediaRestartForTests,
  markPartChoice,
  markWaitForWifi,
  onMediaRestartEnd,
  openingLanguage,
  bytesLabel,
  catchUpPlan,
  defaultParts,
  hasOlderData,
  markPlayNow,
  markSetupFinished,
  markWhySeen,
  MEDIA_SETUP_KEY,
  minutesLeft,
  missingCardPacks,
  mediaSetupStillDue,
  offeredParts,
  percentLabel,
  readMediaSetup,
  restartMediaSetup,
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
    expect(readMediaSetup(s)).toEqual({
      updating: false,
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      removed: [],
      asked: [],
      waitKnown: [],
    });
    // The language pick writes settings; a relaunch must not turn the player into an updater.
    s.setItem("mc-settings", "{}");
    expect(readMediaSetup(s)).toEqual({
      updating: false,
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      removed: [],
      asked: [],
      waitKnown: [],
    });
  });

  it("is an update when settings or saves were there first", () => {
    const s = storage({ "mc-settings": "{}" });
    expect(hasOlderData(s)).toBe(true);
    expect(readMediaSetup(s)).toEqual({
      updating: true,
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      removed: [],
      asked: [],
      waitKnown: [],
    });
    markWhySeen(s);
    expect(JSON.parse(s.getItem(MEDIA_SETUP_KEY)!)).toMatchObject({
      updating: true,
      whySeen: true,
      finished: false,
      parts: [],
    });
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
    expect(offeredParts("en")).toEqual(["cards", "art", "music"]);
    expect(offeredParts("es")).toEqual(["cards", "keepEnglish", "art", "music"]);
    expect([...defaultParts("es")]).toEqual(["cards", "art", "music"]);
  });

  it("lists the cards still missing", () => {
    const packs = [
      { name: "card-art-core", dir: "assets/card-art/bundles/core", size: 1, url: "", sha256: "a" },
      { name: "music-x", dir: "music/x", size: 1, url: "", sha256: "b" },
    ];
    expect(missingCardPacks(packs, "en", new Set()).map((p) => p.name)).toEqual(["card-art-core"]);
    expect(missingCardPacks(packs, "en", new Set(["card-art-core"]))).toEqual([]);
  });

  it("needs no English fill-in once the whole English set is installed", () => {
    const packs = [
      { name: "card-art-core", dir: "assets/card-art/bundles/core", size: 1, url: "", sha256: "a" },
      { name: "card-art-es", dir: "assets/card-art-locales/es/bundles/cards", size: 1, url: "", sha256: "b" },
      { name: "card-art-es-fill", dir: "assets/card-art/bundles/cards", size: 1, url: "", sha256: "c" },
    ];
    expect(missingCardPacks(packs, "es", new Set()).map((p) => p.name)).toEqual(["card-art-es", "card-art-es-fill"]);
    expect(missingCardPacks(packs, "es", new Set(["card-art-core"])).map((p) => p.name)).toEqual(["card-art-es"]);
  });
});

describe("a finished setup", () => {
  it("records that the flow ended and the parts chosen, beside what was there", () => {
    const s = storage({ "mc-settings": "{}" });
    expect(readMediaSetup(s).finished).toBe(false);
    markSetupFinished(new Set(["cards", "music"]), s);
    expect(readMediaSetup(s)).toEqual({
      updating: true,
      whySeen: false,
      finished: true,
      parts: ["cards", "music"],
      playNow: false,
      wifiOnly: false,
      removed: [],
      asked: [],
      waitKnown: [],
    });
  });

  it("records Play now apart from finished, with the Wi-Fi choice, until the cards are in", () => {
    const s = storage();
    markPlayNow(new Set(["cards", "music"]), false, s);
    expect(readMediaSetup(s)).toMatchObject({
      finished: false,
      playNow: true,
      wifiOnly: false,
      parts: ["cards", "music"],
    });
    markSetupFinished(new Set(["cards", "music"]), s);
    expect(readMediaSetup(s)).toMatchObject({ finished: true, playNow: false });
  });

  const pack = (name: string, dir: string) => ({ name, dir, size: 10, url: "", sha256: "aa" });
  const PACKS = [
    pack("card-art-core", "assets/card-art/bundles/cards"),
    pack("card-art-wave2", "assets/card-art/bundles/wave2"),
    pack("music-title", "music/title"),
    pack("music-gameplay", "music/gameplay"),
  ];

  it("downloads a new or repacked card bundle without the flow, and music only where the player still has some", () => {
    const plan = catchUpPlan(
      PACKS,
      "en",
      new Set(["card-art-core", "music-title"]),
      new Set(["card-art-core", "music-title"]),
    );
    expect(plan.packs.map((p) => p.name)).toEqual(["card-art-wave2", "music-gameplay"]);
  });

  it("fetches no music a player never had or chose", () => {
    const plan = catchUpPlan(PACKS, "en", new Set(["card-art-core"]), new Set(["card-art-core"]));
    expect(plan.packs.map((p) => p.name)).toEqual(["card-art-wave2"]);
  });

  it("keeps music current that the player added in Settings after the flow, with no record of it", () => {
    const plan = catchUpPlan(PACKS, "en", new Set(["card-art-core"]), new Set(["card-art-core", "music-title"]));
    expect(plan.packs.map((p) => p.name)).toEqual(["card-art-wave2", "music-title", "music-gameplay"]);
  });

  it("keeps the parts the player chose in the flow, and drops the ones removed in Settings", () => {
    const chosen = catchUpPlan(PACKS, "en", new Set(["card-art-core"]), new Set(["card-art-core"]), ["music"]);
    expect(chosen.packs.map((p) => p.name)).toEqual(["card-art-wave2", "music-title", "music-gameplay"]);
    const removed = catchUpPlan(PACKS, "en", new Set(), new Set(["music-title"]), ["music"], ["music"]);
    expect(removed.packs.map((p) => p.name)).toEqual(["card-art-core", "card-art-wave2"]);
  });

  it("records a Settings download and removal of a part", () => {
    const s = storage();
    markSetupFinished(new Set(["cards", "music"]), s);
    markPartChoice("music", false, s);
    expect(readMediaSetup(s)).toMatchObject({ parts: ["cards"], removed: ["music"] });
    markPartChoice("music", true, s);
    expect(readMediaSetup(s)).toMatchObject({ parts: ["cards", "music"], removed: [] });
  });

  it("takes a Play now off mobile data once the player waits for Wi-Fi for another part", () => {
    const s = storage();
    markPlayNow(new Set(["cards"]), false, s);
    markPartChoice("music", true, s);
    markWaitForWifi(s);
    expect(readMediaSetup(s)).toMatchObject({ playNow: true, wifiOnly: true, parts: ["cards", "music"] });
  });

  it("opens the language step on the device language when the flow offers it", () => {
    expect(openingLanguage("en", ["es-MX", "en-US"])).toBe("es");
    expect(openingLanguage("en", ["fr-FR", "es"])).toBe("es");
    expect(openingLanguage("es", ["fr-FR"])).toBe("es");
    expect(openingLanguage("en", [])).toBe("en");
  });

  it("asks for the parts a Play now chose even before any of them is installed", () => {
    const plan = catchUpPlan(PACKS, "en", new Set(), new Set(), ["music"]);
    expect(plan.packs.map((p) => p.name)).toEqual(PACKS.map((p) => p.name));
  });
});

describe("restartMediaSetup", () => {
  it("rewinds a finished record to a fresh run and keeps what is history", () => {
    const s = storage({
      [MEDIA_SETUP_KEY]: JSON.stringify({
        updating: true,
        whySeen: true,
        finished: true,
        parts: ["cards", "music"],
        playNow: true,
        wifiOnly: true,
        removed: ["keepEnglish"],
      }),
    });
    restartMediaSetup(s);
    expect(readMediaSetup(s)).toMatchObject({
      updating: true,
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      removed: ["keepEnglish"],
    });
  });

  it("makes the flow due again for the routed page", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify({ finished: true }) });
    expect(mediaSetupStillDue(readMediaSetup(s))).toBe(false);
    restartMediaSetup(s);
    expect(mediaSetupStillDue(readMediaSetup(s))).toBe(true);
  });
});

it("counts a record from before the question was kept as asked only once its player is past the flow (#1721)", () => {
  const asked = (record: object) => readMediaSetup(storage({ [MEDIA_SETUP_KEY]: JSON.stringify(record) })).asked;
  expect(asked({ finished: true })).toEqual(["cards", "keepEnglish", "music"]);
  expect(asked({ playNow: true })).toEqual(["cards", "keepEnglish", "music"]);
  expect(asked({ finished: false })).toEqual([]);
});

describe("a rerun that does not finish", () => {
  const FINISHED = {
    updating: false,
    whySeen: true,
    finished: true,
    parts: ["cards", "music"],
    playNow: false,
    wifiOnly: false,
    removed: [],
    asked: [],
    waitKnown: [],
  };

  it("goes back to the finished record, parts and all", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    restartMediaSetup(s);
    restartMediaSetup(s); // a second press keeps the first snapshot
    expect(readMediaSetup(s)).toMatchObject({ finished: false, parts: [] });
    endMediaRestart(s);
    expect(readMediaSetup(s)).toEqual(FINISHED);
    expect(JSON.parse(s.getItem(MEDIA_SETUP_KEY)!)).not.toHaveProperty("before");
  });

  it("drops the snapshot once the flow finishes or plays now", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    restartMediaSetup(s);
    markSetupFinished(new Set(["cards"]), s);
    expect(readMediaSetup(s)).toMatchObject({ finished: true, parts: ["cards"] });
    expect(readMediaSetup(s).before).toBeUndefined();
    restartMediaSetup(s);
    markPlayNow(new Set(["cards"]), false, s);
    expect(readMediaSetup(s).before).toBeUndefined();
    endMediaRestart(s);
    expect(readMediaSetup(s)).toMatchObject({ playNow: true });
  });

  it("brings back what an unfinished player had chosen, and has nothing to go back to with nothing chosen", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify({ ...FINISHED, finished: false, parts: ["music"] }) });
    restartMediaSetup(s);
    endMediaRestart(s);
    expect(readMediaSetup(s)).toMatchObject({ finished: false, parts: ["music"] });
    const bare = storage({ [MEDIA_SETUP_KEY]: JSON.stringify({ ...FINISHED, finished: false, parts: [] }) });
    restartMediaSetup(bare);
    expect(readMediaSetup(bare).before).toBeUndefined();
  });

  it("tells the language watch how a rerun ended", () => {
    const heard: string[] = [];
    const stop = onMediaRestartEnd((end) => heard.push(end));
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    endMediaRestart(s); // no rerun: silent
    restartMediaSetup(s);
    endMediaRestart(s);
    restartMediaSetup(s);
    markSetupFinished(new Set(["cards"]), s);
    markSetupFinished(new Set(["cards"]), s); // no rerun: silent
    stop();
    expect(heard).toEqual(["abandoned", "finished"]);
  });
});

describe("endStaleMediaRestart", () => {
  const FINISHED = { finished: true, whySeen: true, parts: ["cards", "music"], playNow: false };

  it("ends a rerun this launch did not start, and says so", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    restartMediaSetup(s);
    resetMediaRestartForTests(); // a reload forgets it
    expect(endStaleMediaRestart(s)).toBe(true);
    expect(readMediaSetup(s)).toMatchObject({ finished: true, parts: ["cards", "music"] });
    expect(readMediaSetup(s).before).toBeUndefined();
  });

  it("leaves a rerun started this launch alone", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    restartMediaSetup(s);
    expect(endStaleMediaRestart(s)).toBe(false);
    expect(readMediaSetup(s)).toMatchObject({ finished: false, before: { finished: true } });
  });

  it("does nothing without a rerun", () => {
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify(FINISHED) });
    resetMediaRestartForTests();
    expect(endStaleMediaRestart(s)).toBe(false);
    expect(readMediaSetup(s)).toMatchObject({ finished: true });
  });
});

describe("the version 2 style pictures", () => {
  const file = (name: string, dir: string) => ({ name, dir, size: 1, url: "", sha256: name });
  const packs = [
    file("card-art-core", "assets/card-art/bundles/cards"),
    file("card-art-v2", "assets/card-art/bundles/cards-v2"),
    file("card-art-es", "assets/card-art-locales/es/bundles/cards"),
    file("card-art-es-v2", "assets/card-art-locales/es/bundles/cards-v2"),
  ];
  const plan = (
    lang: "en" | "es",
    installed: string[],
    chosen: ("cards" | "v2Art")[],
    removed: "v2Art"[] = [],
    style = true,
  ) =>
    catchUpPlan(packs, lang, new Set(installed), new Set(installed), chosen, removed, style).packs.map((p) => p.name);

  it("are never on by themselves: not offered on the first launch, not in the catch-up", () => {
    expect(offeredParts("en")).not.toContain("v2Art");
    expect(defaultParts("es").has("v2Art")).toBe(false);
    expect(plan("en", ["card-art-core"], ["cards"])).toEqual([]);
  });

  it("stay chosen through a rerun of the flow, which does not ask about them, unless they were removed", () => {
    for (const end of [
      markSetupFinished,
      (parts: ReadonlySet<"cards">, to: ReturnType<typeof storage>) => markPlayNow(parts, false, to),
    ]) {
      const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify({ finished: true, parts: ["cards", "music", "v2Art"] }) });
      restartMediaSetup(s);
      end(new Set(["cards"]), s);
      expect(new Set(readMediaSetup(s).parts)).toEqual(new Set(["cards", "v2Art"]));
    }
    const s = storage({ [MEDIA_SETUP_KEY]: JSON.stringify({ finished: true, parts: ["cards", "v2Art"] }) });
    markPartChoice("v2Art", false, s);
    restartMediaSetup(s);
    markSetupFinished(new Set(["cards"]), s);
    expect(readMediaSetup(s).parts).toEqual(["cards"]);
  });

  it("follow a player who chose them to another card language, until they remove them", () => {
    const had = ["card-art-core", "card-art-v2"];
    expect(plan("es", had, ["cards", "v2Art"])).toEqual(["card-art-es", "card-art-es-v2"]);
    expect(plan("es", had, ["cards"], ["v2Art"])).toEqual(["card-art-es"]);
    // Back on the official style: nothing would show them.
    expect(plan("es", had, ["cards", "v2Art"], [], false)).toEqual(["card-art-es"]);
  });

  it("are kept current only while their style is on, also for a player whose all-media file had them", () => {
    const outdated = (style: boolean) =>
      catchUpPlan(
        packs,
        "en",
        new Set(["card-art-core"]),
        new Set(["card-art-core", "card-art-v2"]),
        ["cards", "v2Art"],
        [],
        style,
      ).packs.map((p) => p.name);
    expect(outdated(false)).toEqual([]);
    expect(outdated(true)).toEqual(["card-art-v2"]);
  });
});
