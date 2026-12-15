/**
 * `house-rule` packs (docs/custom-content-packs.md §11.11): what `mc-pack validate` accepts and refuses, and what the
 * build's preview leads with. The two community house rules (Lost Traits, GMW Fixes) are built and validated as they
 * ship by `community-packs.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { PLAYABLE_CARDS, type AnyCard, type PlayerCard } from "@mc/content";
import { assemblePack, type PackSource } from "./build.js";
import { buildPreview } from "./preview.js";
import { publishIssues, validatePack, type PackInput } from "./validate.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

function source(over: Partial<PackSource["author"]> = {}, extra: Partial<Omit<PackSource, "author">> = {}): PackSource {
  return {
    author: {
      id: "test-rule",
      version: "1.0.0",
      kind: "house-rule",
      name: "Test Rule",
      authors: ["Tester"],
      description: "A house rule for the tests.",
      license: "test",
      requires: { app: ">=0.1.0" },
      languages: { base: "en", available: ["en"] },
      houseRule: {
        traitAdditions: [
          { code: "01001a", traits: ["Web-Warrior"] },
          { code: "14001b", traits: ["Mutant"] },
        ],
      },
      ...over,
    },
    cards: [],
    abilities: {},
    decks: [],
    scenarios: [],
    assets: new Map([
      ["CREDITS.md", bytes("credits")],
      ["PERMISSION.md", bytes("permission")],
      ["cards/en/01001a.webp", bytes("face 1")],
      ["cards/en/14001b.webp", bytes("face 2")],
    ]),
    ...extra,
  };
}

const issuesOf = (pack: PackInput): string[] => validatePack(pack).map((i) => `${i.path}: ${i.message}`);

describe("house-rule packs", () => {
  it("validates a rule that adds traits to official faces, with rebuilt pictures under their codes", () => {
    expect(issuesOf(assemblePack(source()))).toEqual([]);
    expect(
      issuesOf(
        assemblePack(
          source({
            houseRule: {
              traitAdditions: [
                { code: "01001a", traits: ["Web-Warrior"] },
                { code: "14001b", traits: ["Mutant"] },
              ],
            },
          }),
        ),
      ),
    ).toEqual([]);
  });

  it("validates a rule that only enables a mode, with scheme-stage faces (GMW Fixes: 16107b)", () => {
    const pack = assemblePack(
      source(
        { houseRule: { enablesMode: "balanced" } },
        {
          assets: new Map([
            ["CREDITS.md", bytes("credits")],
            ["PERMISSION.md", bytes("permission")],
            ["cards/en/16107b.webp", bytes("stage 2B")],
            ["cards/en/16070.webp", bytes("The Collector")],
          ]),
        },
      ),
    );
    expect(issuesOf(pack)).toEqual([]);
  });

  it("shows no face a rule does not own: a trait rule's other cards, a mode pack's non-Balanced cards", () => {
    const traits = assemblePack(
      source({}, { assets: new Map([...source().assets, ["cards/en/01019a.webp", bytes("not listed")]]) }),
    );
    expect(issuesOf(traits).join("\n")).toMatch(/"01019a" is not a card of this pack/);
    const mode = assemblePack(
      source(
        { houseRule: { enablesMode: "balanced" } },
        { assets: new Map([...source().assets, ["cards/en/16070.webp", bytes("Balanced card")]]) },
      ),
    );
    // 01001a and 14001b are official faces, but not Balanced cards.
    const issues = issuesOf(mode).join("\n");
    expect(issues).toMatch(/"01001a" is not a card of this pack/);
    expect(issues).toMatch(/"14001b" is not a card of this pack/);
    expect(issues).not.toMatch(/"16070"/);
  });

  it("refuses a pack that is both a mode and trait additions (the traits would never apply)", () => {
    const both = assemblePack(
      source({ houseRule: { enablesMode: "balanced", traitAdditions: [{ code: "01001a", traits: ["Mutant"] }] } }),
    );
    expect(issuesOf(both).join("\n")).toMatch(/enablesMode and traitAdditions cannot be combined/);
  });

  it("refuses a code that is no official face, a code listed twice, and an empty trait list", () => {
    const issues = issuesOf(
      assemblePack(
        source({
          houseRule: {
            traitAdditions: [
              { code: "x.test-rule.01a", traits: ["Mutant"] },
              { code: "01001a", traits: ["Web-Warrior"] },
              { code: "01001a", traits: [] },
            ],
          },
        }),
      ),
    ).join("\n");
    expect(issues).toMatch(/code "x\.test-rule\.01a" is not a face of an official card/);
    expect(issues).toMatch(/code "01001a" is listed twice/);
    expect(issues).toMatch(/traits must list at least one trait name/);
  });

  it("only adds: a field other than code and traits is refused", () => {
    const pack = assemblePack(
      source({ houseRule: { traitAdditions: [{ code: "01001a", traits: ["Mutant"], remove: ["Avenger"] } as never] } }),
    );
    expect(issuesOf(pack).join("\n")).toMatch(/remove: is not a trait addition field/);
  });

  it("refuses card records, abilities and a picture of a face it does not rebuild", () => {
    const card = { id: "x.test-rule.01", type: "event", name: "Nope" } as unknown as AnyCard;
    const pack = assemblePack(
      source(
        {},
        {
          cards: [card],
          assets: new Map([...source().assets, ["cards/en/99999a.webp", bytes("not a card")]]),
        },
      ),
    );
    const issues = issuesOf(pack).join("\n");
    expect(issues).toMatch(/a house-rule pack adds only cards for an official hero that no deck must hold/);
    expect(issues).toMatch(/"99999a" is not a card of this pack/);
  });

  it("may add a card for an official hero that no deck must hold (optionalForIdentity, #890 item 13)", () => {
    const base = PLAYABLE_CARDS.find(
      (c) => c.type === "upgrade" && "aspect" in c && c.aspect === "basic",
    ) as PlayerCard;
    const card = {
      ...base,
      id: "x.test-rule.01",
      setCode: "test-rule",
      name: "House Card",
      aspect: "hero:14001a",
      optionalForIdentity: true,
      abilities: [],
    } as unknown as AnyCard;
    const assets = new Map([
      ["CREDITS.md", bytes("credits")],
      ["PERMISSION.md", bytes("permission")],
      ["cards/en/x.test-rule.01.webp", bytes("face")],
    ]);
    const ok = assemblePack(source({ houseRule: {} }, { cards: [card], assets }));
    expect(issuesOf(ok)).toEqual([]);
    const { optionalForIdentity: _optional, ...required } = card as unknown as Record<string, unknown>;
    const refused = issuesOf(
      assemblePack(source({ houseRule: {} }, { cards: [required as unknown as AnyCard], assets })),
    );
    expect(refused.join("\n")).toMatch(/adds only cards for an official hero/);
  });

  it("needs its houseRule, which must do something, and no other kind may carry one", () => {
    const { houseRule: _rule, ...noRule } = source().author;
    expect(issuesOf(assemblePack({ ...source(), author: noRule })).join("\n")).toMatch(/needs its houseRule/);
    expect(issuesOf(assemblePack(source({ houseRule: {} }))).join("\n")).toMatch(/does nothing/);
    expect(issuesOf(assemblePack(source({ houseRule: { enablesMode: "chaos" as never } }))).join("\n")).toMatch(
      /enablesMode: must be one of balanced/,
    );
    const hero = assemblePack(source({ kind: "hero" }));
    expect(issuesOf(hero).join("\n")).toMatch(/only a "house-rule" pack may carry a house rule/);
  });

  it("publishes like any pack once its permission is granted", () => {
    const pack = assemblePack(source());
    expect(publishIssues(pack).length).toBeGreaterThan(0);
    const granted = assemblePack(
      source({
        permission: {
          status: "granted",
          by: "Tester",
          date: "2026-11-13",
          evidence: "here",
          scope: "inclusion",
          languages: ["en"],
        },
      }),
    );
    expect(publishIssues(granted)).toEqual([]);
  });

  it("leads its preview with the first face it rebuilds, which is also the thumbnail", () => {
    const { preview, thumbFrom } = buildPreview(assemblePack(source()));
    expect(preview.featured).toEqual({ cardId: "01001a", images: ["cards/en/01001a.webp"] });
    expect(preview.cards).toEqual([]);
    expect(preview.images).toEqual(["cards/en/01001a.webp", "cards/en/14001b.webp"]);
    expect(thumbFrom).toBe("cards/en/01001a.webp");
  });

  it("carries the rule into the built pack.json", () => {
    const pack = assemblePack(source());
    expect(pack.manifest.kind).toBe("house-rule");
    expect(pack.manifest.houseRule).toEqual(source().author.houseRule);
  });
});

describe("house-rule packs: a houseRuleScope checklist (#1443)", () => {
  const checklist = (identities: readonly (readonly string[])[], extra: Record<string, unknown> = {}) => ({
    id: "heroes",
    kind: "checklist" as const,
    label: "Heroes",
    options: identities.map((codes, index) => ({
      value: `hero-${index}`,
      label: `Hero ${index}`,
      scope: { identities: [...codes] },
    })),
    effect: { kind: "houseRuleScope" as const },
    ...extra,
  });
  const issuesWith = (settings: unknown): string =>
    issuesOf(assemblePack(source({ settings: settings as never }))).join("\n");

  it("accepts options that name the identities the trait additions cover, an alter-ego addition under its `a` code", () => {
    expect(issuesWith([checklist([["01001a"], ["14001a"]])])).toBe("");
  });

  it("refuses an identity no trait addition covers, and an identity named twice", () => {
    expect(issuesWith([checklist([["01001a"], ["99999a"]])])).toMatch(
      /options\[1\]: scope.identities names "99999a", which no trait addition/,
    );
    expect(issuesWith([checklist([["01001a"], ["01001a"]])])).toMatch(/is already named by options\[0\]/);
  });

  it("refuses a code that is not an identity's a face", () => {
    expect(issuesWith([checklist([["01001a"], ["14001b"]])])).toMatch(
      /"14001b", which is not a hero identity's `a` face/,
    );
  });

  it("needs trait additions on the pack's houseRule, and takes only one scope checklist", () => {
    const modeOnly = assemblePack(
      source({ houseRule: { enablesMode: "balanced" }, settings: [checklist([["01001a"]])] as never }),
    );
    expect(issuesOf(modeOnly).join("\n")).toMatch(
      /effect houseRuleScope needs the pack's houseRule to have traitAdditions/,
    );
    expect(issuesWith([checklist([["01001a"]]), checklist([["14001a"]], { id: "other" })])).toMatch(
      /already used by settings\[0\]/,
    );
  });
});

describe("house-rule packs: checklist scopes for changes and cards (#1443)", () => {
  const checklist = (scopes: readonly Record<string, unknown>[]) => [
    {
      id: "parts",
      kind: "checklist" as const,
      label: "Parts",
      options: scopes.map((scope, index) => ({
        value: `opt-${index}`,
        label: `Option ${index}`,
        default: false,
        scope,
      })),
      effect: { kind: "houseRuleScope" as const },
    },
  ];
  const modeAssets = new Map([
    ["CREDITS.md", bytes("credits")],
    ["PERMISSION.md", bytes("permission")],
    ["cards/en/16107b.webp", bytes("stage 2B")],
  ]);
  const mode = (scopes: readonly Record<string, unknown>[]): string =>
    issuesOf(
      assemblePack(
        source(
          { houseRule: { enablesMode: "balanced" }, settings: checklist(scopes) as never },
          { assets: modeAssets },
        ),
      ),
    ).join("\n");

  it("accepts the optional changes of the mode the pack enables", () => {
    expect(mode([{ changes: ["spacePirates", "kreeSupremacy"] }, { changes: ["trimStandard"] }])).toBe("");
  });

  it("refuses a change the mode does not offer, and changes on a pack that enables no mode", () => {
    expect(mode([{ changes: ["spacePirates"] }, { changes: ["nope"] }])).toMatch(
      /options\[1\]: scope.changes names "nope", which is not an optional change of the balanced mode/,
    );
    const traits = issuesOf(
      assemblePack(
        source({ settings: checklist([{ identities: ["01001a"] }, { changes: ["spacePirates"] }]) as never }),
      ),
    ).join("\n");
    expect(traits).toMatch(/options\[1\]: scope.changes needs the pack's houseRule to have enablesMode/);
  });

  it("says an unknown enablesMode is the problem, not a missing one", () => {
    const issues = issuesOf(
      assemblePack(
        source(
          {
            houseRule: { enablesMode: "chaos" as never },
            settings: checklist([{ changes: ["spacePirates"] }, {}]) as never,
          },
          { assets: modeAssets },
        ),
      ),
    ).join("\n");
    expect(issues).toMatch(/enablesMode "chaos" is not a known mode \(balanced\)/);
  });

  describe("cards", () => {
    const base = PLAYABLE_CARDS.find(
      (c) => c.type === "upgrade" && "aspect" in c && c.aspect === "basic",
    ) as PlayerCard;
    const card = (n: number): AnyCard =>
      ({
        ...base,
        id: `x.test-rule.0${n}`,
        setCode: "test-rule",
        name: `House Card ${n}`,
        aspect: "hero:14001a",
        optionalForIdentity: true,
        abilities: [],
      }) as unknown as AnyCard;
    const assets = new Map([
      ["CREDITS.md", bytes("credits")],
      ["PERMISSION.md", bytes("permission")],
      ["cards/en/x.test-rule.01.webp", bytes("one")],
      ["cards/en/x.test-rule.02.webp", bytes("two")],
    ]);
    const cards = (scopes: readonly Record<string, unknown>[]): string =>
      issuesOf(
        assemblePack(
          source({ houseRule: {}, settings: checklist(scopes) as never }, { cards: [card(1), card(2)], assets }),
        ),
      ).join("\n");

    it("accepts a pack with no trait additions and no mode when its options name its own cards", () => {
      expect(cards([{ cards: ["x.test-rule.01"] }, { cards: ["x.test-rule.02"] }])).toBe("");
    });

    it("refuses a card the pack does not bring, and a card named by two options", () => {
      expect(cards([{ cards: ["x.test-rule.01"] }, { cards: ["x.test-rule.09"] }])).toMatch(
        /options\[1\]: scope.cards names "x.test-rule.09", which is not a card of this pack/,
      );
      expect(cards([{ cards: ["x.test-rule.01"] }, { cards: ["x.test-rule.01"] }])).toMatch(
        /is already named by options\[0\]/,
      );
    });

    it("asks for a houseRule once per setting, however many cards name it", () => {
      const { houseRule: _rule, ...noRule } = source().author;
      const issues = issuesOf(
        assemblePack({
          ...source({}, { cards: [card(1), card(2)], assets }),
          author: {
            ...noRule,
            settings: checklist([{ cards: ["x.test-rule.01"] }, { cards: ["x.test-rule.02"] }]) as never,
          },
        }),
      ).filter((issue) => issue.includes("scope.cards needs the pack to have a houseRule"));
      expect(issues).toHaveLength(1);
    });

    it("an effect with nothing to scope is still refused", () => {
      expect(cards([{}, {}])).toMatch(/needs the pack's houseRule to have traitAdditions/);
    });
  });
});
