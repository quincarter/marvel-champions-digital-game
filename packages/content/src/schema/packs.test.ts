import { describe, expect, it } from "vitest";
import {
  customCardPrefix,
  isCustomCardCode,
  isLanguageTag,
  isPackId,
  isSafePackPath,
  packCardImagePath,
  packIdOfCardCode,
  parsePackCardImagePath,
  resolvePackCardImage,
  isPackCoverPath,
  packAchievementProblems,
  parsePackAchievements,
  checklistOptionOn,
  PACK_HOUSE_RULE_CHANGES,
  type PackChecklistOption,
  packSettingProblems,
  parsePackSettings,
  resolvePackText,
  PACK_SETTINGS_MAX,
  PACK_ACHIEVEMENTS_MAX,
  PACK_TAG_MAX_LENGTH,
  PACK_TAGS_MAX,
  PACK_UNLOCK_MODES,
  PACK_WAVE_IDS,
  packCatalogFieldProblems,
  parsePackTags,
  parsePackUnlock,
  parsePackWave,
  webpSize,
} from "./packs.js";

describe("pack covers", () => {
  /** A RIFF/WEBP file whose first chunk is `chunk` with `body` from byte 20. */
  const webp = (chunk: string, body: number[]): Uint8Array => {
    const out = new Uint8Array(32);
    [..."RIFF"].forEach((c, i) => (out[i] = c.charCodeAt(0)));
    out[4] = out.length - 8;
    [...`WEBP${chunk}`].forEach((c, i) => (out[8 + i] = c.charCodeAt(0)));
    body.forEach((b, i) => (out[20 + i] = b));
    return out;
  };

  it("reads a lossy, lossless and extended WebP's size", () => {
    // VP8: frame tag, start code 9d 01 2a, then 14-bit width and height (600 = 0x258, 984 = 0x3d8).
    expect(webpSize(webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x58, 0x02, 0xd8, 0x03]))).toEqual({
      width: 600,
      height: 984,
    });
    // VP8L: signature 0x2f, then width-1 and height-1 in 14 bits each: 599 | 983 << 14.
    const bits = 599 | (983 << 14);
    expect(webpSize(webp("VP8L", [0x2f, bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, bits >>> 24]))).toEqual({
      width: 600,
      height: 984,
    });
    // VP8X: flags, then width-1 and height-1 in 24 bits each.
    expect(webpSize(webp("VP8X", [0, 0, 0, 0, 0x57, 0x02, 0, 0xd7, 0x03, 0]))).toEqual({ width: 600, height: 984 });
  });

  it("is undefined for bytes that are not WebP", () => {
    expect(
      webpSize(new TextEncoder().encode("\x89PNG\r\n\x1a\n and some more bytes to be long enough")),
    ).toBeUndefined();
    expect(webpSize(new Uint8Array(4))).toBeUndefined();
    // Truncated: the RIFF header promises more bytes than the file has.
    const whole = webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x58, 0x02, 0xd8, 0x03]);
    expect(webpSize(whole)).toBeDefined();
    expect(webpSize(whole.subarray(0, 31))).toBeUndefined();
    expect(webpSize(webp("VP8 ", [0, 0, 0, 1, 2, 3]))).toBeUndefined();
  });

  it("names a .webp file at a safe path", () => {
    expect(isPackCoverPath("cover.webp")).toBe(true);
    expect(isPackCoverPath("art/cover.webp")).toBe(true);
    expect(isPackCoverPath("cover.png")).toBe(false);
    expect(isPackCoverPath("../cover.webp")).toBe(false);
  });
});

describe("custom pack ids and codes", () => {
  it("accepts kebab-case pack ids only", () => {
    expect(isPackId("fan-gwenpool")).toBe(true);
    expect(isPackId("Fan-Gwenpool")).toBe(false);
    expect(isPackId("fan--x")).toBe(false);
    expect(isPackId("")).toBe(false);
  });

  it("namespaces custom card codes under x.<pack-id>.", () => {
    expect(customCardPrefix("fan-gwenpool")).toBe("x.fan-gwenpool.");
    expect(isCustomCardCode("x.fan-gwenpool.01a")).toBe(true);
    expect(isCustomCardCode("01001a")).toBe(false);
    expect(packIdOfCardCode("x.fan-gwenpool.01a")).toBe("fan-gwenpool");
    expect(packIdOfCardCode("01001a")).toBeUndefined();
  });

  it("rejects pack paths that could escape the pack", () => {
    expect(isSafePackPath("cards/x.a.01.webp")).toBe(true);
    expect(isSafePackPath("../secret")).toBe(false);
    expect(isSafePackPath("/abs")).toBe(false);
    expect(isSafePackPath("a//b")).toBe(false);
    expect(isSafePackPath(String.raw`a\b`)).toBe(false);
  });
});

describe("per-language pack pictures", () => {
  const languages = { base: "en", available: ["en", "es"] } as const;
  const files = new Set(["cards/en/x.a.01a.webp", "cards/es/x.a.01a.webp", "cards/en/x.a.02.webp"]);
  const has = (path: string): boolean => files.has(path);

  it("names the picture path and reads it back", () => {
    expect(packCardImagePath("es", "x.a.01a")).toBe("cards/es/x.a.01a.webp");
    expect(parsePackCardImagePath("cards/es/x.a.01a.webp")).toEqual({ lang: "es", code: "x.a.01a" });
    expect(parsePackCardImagePath("art/hero.webp")).toBeUndefined();
    expect(parsePackCardImagePath("cards/es/sub/x.webp")).toBeUndefined();
  });

  it("uses the wanted language where the pack has it", () => {
    expect(resolvePackCardImage(languages, "x.a.01a", "es", has)).toBe("cards/es/x.a.01a.webp");
  });

  it("falls back to the base language for a card the translation lacks", () => {
    expect(resolvePackCardImage(languages, "x.a.02", "es", has)).toBe("cards/en/x.a.02.webp");
  });

  it("falls back for a language the pack does not carry, and gives nothing for a missing card or no languages", () => {
    expect(resolvePackCardImage(languages, "x.a.01a", "fr", has)).toBe("cards/en/x.a.01a.webp");
    expect(resolvePackCardImage(languages, "x.a.99", "en", has)).toBeUndefined();
    expect(resolvePackCardImage(undefined, "x.a.01a", "en", has)).toBeUndefined();
  });

  it("accepts language tags a folder name can carry", () => {
    expect(isLanguageTag("es")).toBe(true);
    expect(isLanguageTag("pt-BR")).toBe(true);
    expect(isLanguageTag("EN")).toBe(false);
    expect(isLanguageTag("e")).toBe(false);
    expect(isLanguageTag("../x")).toBe(false);
  });
});

describe("pack achievements", () => {
  const context = {
    packId: "demo",
    heroIds: new Set(["x.demo.01a"]),
    scenarioIds: new Set(["demo-menace"]),
    campaignIds: new Set(["demo-saga"]),
    houseRuleToggle: false,
  };
  const one = (when: unknown, over: Record<string, unknown> = {}) => [
    { id: "a-one", name: "A One", description: "Does a thing.", when, ...over },
  ];
  const problems = (list: unknown, ctx = context) => packAchievementProblems(list, ctx).join("\n");

  it("accepts each measure with the filters that name the pack's own content", () => {
    expect(problems(undefined)).toBe("");
    expect(problems(one({ win: true, hero: "x.demo.01a", expert: true }))).toBe("");
    expect(problems(one({ play: true, villain: "demo-menace" }))).toBe("");
    expect(problems(one({ gamesWon: 5 }))).toBe("");
    expect(problems(one({ gamesPlayed: 10, hero: "x.demo.01a" }))).toBe("");
    expect(problems(one({ campaignWon: "demo-saga" }))).toBe("");
    expect(problems(one({ win: true, houseRule: "demo" }), { ...context, houseRuleToggle: true })).toBe("");
  });

  it("needs exactly one measure, and refuses unknown conditions", () => {
    expect(problems(one({}))).toContain("exactly one of");
    expect(problems(one({ win: true, play: true }))).toContain("exactly one of");
    expect(problems(one({ expert: true }))).toContain("exactly one of");
    expect(problems(one({ win: true, code: "alert(1)" }))).toContain("when.code is not a condition");
    expect(problems(one("win"))).toContain("when must be a condition object");
    expect(problems(one({ win: true }, { extra: 1 }))).toContain("extra is not an achievement field");
  });

  it("checks values: flags are true, counts are whole numbers in range, ids are text", () => {
    expect(problems(one({ win: false }))).toContain("when.win must be true");
    expect(problems(one({ gamesWon: 0 }))).toContain("when.gamesWon must be a whole number");
    expect(problems(one({ gamesWon: 2.5 }))).toContain("when.gamesWon must be a whole number");
    expect(problems(one({ gamesPlayed: 1001 }))).toContain("when.gamesPlayed must be a whole number");
    expect(problems(one({ win: true, hero: 7 }))).toContain("when.hero must be an id");
    expect(problems(one({ campaignWon: "demo-saga", expert: true }))).toContain("takes no filters");
  });

  it("only lets conditions name the pack's own heroes, scenarios, campaigns and house rule", () => {
    expect(problems(one({ win: true, hero: "x.other.01a" }))).toContain("is not one of this pack's heroes");
    expect(problems(one({ win: true, hero: "01001a" }))).toContain("is not one of this pack's heroes");
    expect(problems(one({ win: true, villain: "rhino" }))).toContain("is not one of this pack's scenarios");
    expect(problems(one({ campaignWon: "other-saga" }))).toContain("is not one of this pack's campaigns");
    expect(problems(one({ win: true, houseRule: "other" }))).toContain("must be this pack's own id");
    expect(problems(one({ win: true, houseRule: "demo" }))).toContain("needs a house-rule pack");
  });

  it("limits ids, text lengths and the count, and wants ids unique in the pack", () => {
    expect(problems(one({ win: true }, { id: "Bad Id" }))).toContain("id must be lowercase");
    expect(problems(one({ win: true }, { name: "n".repeat(49) }))).toContain("name is 49 characters");
    expect(problems(one({ win: true }, { description: "" }))).toContain("description must be non-empty");
    expect(problems(one({ win: true }, { description: "d".repeat(161) }))).toContain("description is 161 characters");
    const twice = [...one({ win: true }), ...one({ play: true })];
    expect(problems(twice)).toContain('id "a-one" is used by two achievements');
    const many = Array.from({ length: PACK_ACHIEVEMENTS_MAX + 1 }, (_, i) => ({
      id: `a-${i}`,
      name: "N",
      description: "D",
      when: { win: true },
    }));
    expect(problems(many)).toContain("over the 24 limit");
    expect(problems({ id: "x" })).toContain("must be a list");
  });

  it("parses untrusted data down to the well-formed entries, once each", () => {
    const parsed = parsePackAchievements([
      ...one({ win: true }),
      ...one({ play: true }),
      { id: "bad", name: "x", description: "y", when: { hax: 1 } },
      "nope",
    ]);
    expect(parsed).toEqual([{ id: "a-one", name: "A One", description: "Does a thing.", when: { win: true } }]);
    expect(parsePackAchievements("nope")).toEqual([]);
    expect(parsePackAchievements(undefined)).toEqual([]);
  });
});

describe("pack tags, wave and unlock", () => {
  it("parses tags: trims, drops bad entries, dedupes ignoring case, caps the count", () => {
    expect(
      parsePackTags(["  Symbiote ", "symbiote", "", "   ", 3, "x".repeat(PACK_TAG_MAX_LENGTH + 1), "Spider-Verse"]),
    ).toEqual(["Symbiote", "Spider-Verse"]);
    expect(parsePackTags(Array.from({ length: 12 }, (_, i) => `tag${i}`))).toHaveLength(PACK_TAGS_MAX);
    expect(parsePackTags("nope")).toEqual([]);
    expect(parsePackTags(undefined)).toEqual([]);
    expect(parsePackTags(["x".repeat(PACK_TAG_MAX_LENGTH)])).toHaveLength(1);
  });

  it("parses a wave as a known cycle id only", () => {
    for (const id of PACK_WAVE_IDS) expect(parsePackWave(id)).toBe(id);
    expect(parsePackWave("cycle2")).toBeUndefined();
    expect(parsePackWave(4)).toBeUndefined();
    expect(parsePackWave(undefined)).toBeUndefined();
  });

  it("parses an unlock mode, anything unknown being open", () => {
    for (const mode of PACK_UNLOCK_MODES) expect(parsePackUnlock(mode)).toBe(mode);
    expect(parsePackUnlock("sometimes")).toBe("open");
    expect(parsePackUnlock(undefined)).toBe("open");
    expect(parsePackUnlock(1)).toBe("open");
  });

  it("reports what is wrong with the three fields", () => {
    expect(packCatalogFieldProblems({})).toEqual([]);
    expect(packCatalogFieldProblems({ tags: ["A", "B"], wave: "cycle5", unlock: "wins" })).toEqual([]);
    const many = packCatalogFieldProblems({ tags: Array.from({ length: PACK_TAGS_MAX + 1 }, (_, i) => `t${i}`) });
    expect(many.join()).toMatch(/over the 8 limit/);
    const bad = packCatalogFieldProblems({
      tags: ["Aggression", " aggression", "y".repeat(25), "", 7],
      wave: "cycle2",
      unlock: "later",
    }).join("\n");
    expect(bad).toMatch(/tags\[1\] "aggression" repeats "Aggression"/);
    expect(bad).toMatch(/tags\[2\].*over the 24 limit/);
    expect(bad).toMatch(/tags\[3\] must not be empty/);
    expect(bad).toMatch(/tags\[4\] must be text/);
    expect(bad).toMatch(/wave "cycle2" is not a known wave/);
    expect(bad).toMatch(/unlock "later" is not a known mode/);
    expect(packCatalogFieldProblems({ tags: "x" })).toEqual(["tags must be a list of text"]);
  });
});

describe("pack settings", () => {
  const toggle = { id: "hard-mode", kind: "toggle", default: false, label: "Hard mode" };
  const choice = {
    id: "art-style",
    kind: "choice",
    default: "classic",
    label: { en: "Art", es: "Arte" },
    detail: { en: "Which art." },
    options: [
      { value: "classic", label: "Classic" },
      { value: "dark", label: { en: "Dark", es: "Oscuro" } },
    ],
  };

  it("accepts no settings, a toggle and a choice", () => {
    expect(packSettingProblems(undefined)).toEqual([]);
    expect(packSettingProblems([toggle, choice])).toEqual([]);
    expect(parsePackSettings([toggle, choice])).toEqual([toggle, choice]);
  });

  it("refuses bad shapes with clear messages", () => {
    const bad = packSettingProblems([
      { ...toggle, default: "no" },
      { ...toggle, id: "Bad Id" },
      { ...choice, default: "light" },
      { ...choice, options: [choice.options[0]] },
      { ...choice, options: [choice.options[0], choice.options[0]] },
      { ...toggle, kind: "slider" },
      { ...toggle, label: "x".repeat(49), extra: 1 },
      { ...toggle, detail: { en: "" } },
    ]).join("; ");
    expect(bad).toMatch(/\[0\] default must be true or false/);
    expect(bad).toMatch(/\[1\] id must be lowercase/);
    expect(bad).toMatch(/\[2\] default must be the value of one of the options/);
    expect(bad).toMatch(/\[3\] options has 1 entries/);
    expect(bad).toMatch(/\[4\] options\[1\].value "classic" is used by two options/);
    expect(bad).toMatch(/\[5\] kind must be one of toggle, choice/);
    expect(bad).toMatch(/\[6\] label is 49 characters, over the 48 limit/);
    expect(bad).toMatch(/\[6\] extra is not a setting field/);
    expect(bad).toMatch(/\[7\] detail.en must be non-empty text/);
    expect(packSettingProblems("x")).toHaveLength(1);
  });

  it("refuses a repeated id and too many settings", () => {
    expect(packSettingProblems([toggle, toggle]).join()).toMatch(/\[1\] id "hard-mode" is used by two settings/);
    const many = Array.from({ length: PACK_SETTINGS_MAX + 1 }, (_, i) => ({ ...toggle, id: `s-${i}` }));
    expect(packSettingProblems(many).join()).toMatch(/over the 12 limit/);
  });

  it("parses leniently: drops invalid and repeated entries, never throws", () => {
    expect(parsePackSettings([toggle, { ...toggle, default: 1 }, toggle, choice, 7])).toEqual([toggle, choice]);
    expect(parsePackSettings("x")).toEqual([]);
    expect(parsePackSettings(undefined)).toEqual([]);
  });

  it("checks a toggle's effect shape (#1443) and keeps a good one when parsing", () => {
    const hide = { ...toggle, effect: { kind: "hideModularSets", sets: ["a-set"] } };
    expect(packSettingProblems([hide, { ...toggle, id: "all", effect: { kind: "hideModularSets" } }])).toEqual([]);
    expect(parsePackSettings([hide])).toEqual([hide]);
    const bad = (effect: unknown) => packSettingProblems([{ ...toggle, effect }]).join();
    expect(bad({ kind: "nope" })).toMatch(/effect.kind must be one of/);
    expect(bad({ kind: "hideModularSets", sets: [] })).toMatch(/non-empty list/);
    expect(bad({ kind: "hideModularSets", sets: ["a", "a"] })).toMatch(/listed twice/);
    expect(bad({ kind: "hideModularSets", sets: [3] })).toMatch(/must be a set id/);
    expect(bad({ kind: "hideModularSets", code: "x" })).toMatch(/effect.code is not an effect field/);
    expect(packSettingProblems([{ ...choice, effect: { kind: "hideModularSets" } }]).join()).toMatch(
      /effect is only for a toggle/,
    );
  });

  describe("a checklist (#1443)", () => {
    const list = {
      id: "heroes",
      kind: "checklist",
      label: { en: "Heroes", es: "Heroes" },
      options: [
        { value: "spider-man", label: "Spider-Man", scope: { identities: ["01001a"] } },
        { value: "hulk", label: "Hulk", default: false, scope: { identities: ["01019a"] } },
      ],
      effect: { kind: "houseRuleScope" },
    };
    const issues = (over: Record<string, unknown>) => packSettingProblems([{ ...list, ...over }]).join("; ");

    it("accepts a checklist and keeps it when parsing", () => {
      expect(packSettingProblems([list])).toEqual([]);
      expect(parsePackSettings([list])).toEqual([list]);
      expect(
        packSettingProblems([
          {
            ...list,
            effect: undefined,
            options: [
              { value: "a", label: "A" },
              { value: "b", label: "B" },
            ],
          },
        ]),
      ).toEqual([]);
    });

    it("reads an option's stored value, falling back to its own default (true when absent)", () => {
      const [spider, hulk] = list.options as unknown as [PackChecklistOption, PackChecklistOption];
      expect(checklistOptionOn(spider, undefined)).toBe(true);
      expect(checklistOptionOn(hulk, undefined)).toBe(false);
      expect(checklistOptionOn(hulk, { hulk: true })).toBe(true);
      expect(checklistOptionOn(spider, { "spider-man": "no" })).toBe(true);
    });

    it("refuses bad options, scopes, defaults and effects", () => {
      expect(issues({ options: [list.options[0]] })).toMatch(/options has 1 entries; a checklist needs 2 to 24/);
      expect(issues({ options: Array.from({ length: 25 }, (_, i) => ({ value: `o-${i}`, label: "O" })) })).toMatch(
        /options has 25 entries/,
      );
      expect(issues({ options: [list.options[0], list.options[0]] })).toMatch(
        /options\[1\].value "spider-man" is used by two options/,
      );
      expect(issues({ options: [{ ...list.options[0], default: "yes" }, list.options[1]] })).toMatch(
        /options\[0\].default must be true or false/,
      );
      expect(issues({ default: true })).toMatch(/default is not a setting field/);
      expect(issues({ effect: { kind: "hideModularSets" } })).toMatch(/effect.kind must be one of houseRuleScope/);
      expect(issues({ effect: { kind: "houseRuleScope", sets: [] } })).toMatch(/effect.sets is not an effect field/);
      expect(issues({ options: [{ ...list.options[0], scope: { bogus: ["x"] } }, list.options[1]] })).toMatch(
        /scope.bogus is not a scope field/,
      );
      expect(issues({ options: [{ ...list.options[0], scope: { identities: [] } }, list.options[1]] })).toMatch(
        /scope.identities must be a non-empty list of ids/,
      );
      expect(
        issues({ options: [{ ...list.options[0], scope: { identities: ["Bad Code"] } }, list.options[1]] }),
      ).toMatch(/must be an identity code/);
    });

    it("names each identity in at most one option, and takes one houseRuleScope per pack", () => {
      expect(
        issues({ options: [list.options[0], { value: "again", label: "Again", scope: { identities: ["01001a"] } }] }),
      ).toMatch(/identities\[0\] "01001a" is already named by options\[0\]/);
      expect(packSettingProblems([list, { ...list, id: "more" }]).join()).toMatch(
        /\[1\] effect houseRuleScope is already used by settings\[0\]/,
      );
    });

    it("accepts cards and changes parts, combinable with identities, and refuses bad or repeated ones", () => {
      const parts = (scope: Record<string, unknown>) => ({
        options: [{ ...list.options[0], scope }, list.options[1]],
      });
      expect(issues(parts({ identities: ["01001a"], cards: ["x.pack.01"], changes: ["spacePirates"] }))).toBe("");
      expect(issues(parts({ cards: [] }))).toMatch(/scope.cards must be a non-empty list of ids/);
      expect(issues(parts({ cards: ["bad id"] }))).toMatch(/scope.cards\[0\] must be a card id/);
      expect(issues(parts({ changes: ["Bad-Change"] }))).toMatch(/scope.changes\[0\] must be a change id/);
      expect(issues(parts({ changes: "spacePirates" }))).toMatch(/scope.changes must be a non-empty list/);
      const twice = (key: "cards" | "changes", id: string) => ({
        options: [
          { ...list.options[0], scope: { [key]: [id] } },
          { value: "again", label: "Again", scope: { [key]: [id] } },
        ],
      });
      expect(issues(twice("cards", "x.pack.01"))).toMatch(/cards\[0\] "x.pack.01" is already named by options\[0\]/);
      expect(issues(twice("changes", "spacePirates"))).toMatch(/changes\[0\] "spacePirates" is already named/);
      expect(PACK_HOUSE_RULE_CHANGES.balanced).toHaveLength(5);
    });

    it("parses only the first houseRuleScope checklist", () => {
      const second = { ...list, id: "more" };
      expect(parsePackSettings([list, second]).map((setting) => setting.id)).toEqual(["heroes"]);
    });

    it("keeps houseRuleScope off a toggle", () => {
      expect(packSettingProblems([{ ...toggle, effect: { kind: "houseRuleScope" } }]).join()).toMatch(
        /effect.kind must be one of hideModularSets/,
      );
    });
  });

  it("resolves text by language, falling back to English", () => {
    expect(resolvePackText("Plain", "es")).toBe("Plain");
    expect(resolvePackText({ en: "Art", es: "Arte" }, "es")).toBe("Arte");
    expect(resolvePackText({ en: "Art" }, "es")).toBe("Art");
    expect(resolvePackText({ en: "Art", es: "Arte" }, "en")).toBe("Art");
  });
});
