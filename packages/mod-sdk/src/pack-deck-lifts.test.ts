import type { AnyCard, PackSetting } from "@mc/content";
import { tinyPack } from "./fixtures/load.js";
import { deckLiftsOfSetting, deckLimitsOf, packDeckLifts } from "./pack-deck-lifts.js";
import { validatePack, type PackInput } from "./validate.js";

/** A basic event of the tiny pack with `extra` fields: no abilities, so only the effect's own checks speak. */
const basic = (number: string, extra: Record<string, unknown>): Record<string, unknown> => ({
  id: `x.tiny-pack.${number}`,
  type: "event",
  name: `Card ${number}`,
  setCode: "tiny-pack",
  cycleId: "tiny-pack",
  collectorNumber: number,
  quantityInSet: 1,
  unique: false,
  cost: 1,
  resourceIcons: { energy: 1 },
  aspect: "basic",
  traits: ["TACTIC"],
  keywords: [],
  deckLimit: 1,
  text: { printed: "Text.", current: "Text." },
  abilities: [],
  ...extra,
});

/** Like the Fantastic Four player cards: a Team-Up event, a FANTASTIC FOUR card, a PSIONIC card, a limited card. */
const TEAM_UP = basic("03", { keywords: [{ name: "teamUp", names: ["Human Torch", "The Thing"] }] });
const FF_ALLY = basic("04", { playRestrictions: { requiresIdentityTrait: "FANTASTIC FOUR" } });
const PSIONIC = basic("05", { playRestrictions: { requiresIdentityTrait: "PSIONIC" } });
const LIMITED = basic("06", { limitedTo: { identities: ["x.tiny-pack.01a"] } });
const PLAIN = basic("07", {});

const toggle = (effect: unknown, extra: Record<string, unknown> = {}) => ({
  id: "ff-for-all",
  kind: "toggle",
  default: false,
  label: "FF cards for every hero",
  effect,
  ...extra,
});

/** The tiny pack with these settings and cards; a card with `limitedTo` is declared as `card:limitedTo`, as it must be. */
async function packWith(settings: unknown, cards: readonly Record<string, unknown>[] = []): Promise<PackInput> {
  const pack = await tinyPack();
  const manifest = structuredClone(pack.manifest) as unknown as { requires: { dslFeatures: string[] } };
  if (cards.some((card) => card.limitedTo !== undefined))
    manifest.requires.dslFeatures = [...manifest.requires.dslFeatures, "card:limitedTo"].sort();
  return {
    ...pack,
    manifest: { ...manifest, settings } as never,
    cards: [...pack.cards, ...(cards as unknown as AnyCard[])],
  };
}

const issues = async (effect: unknown, cards = [TEAM_UP, FF_ALLY, PSIONIC, LIMITED, PLAIN]): Promise<string> =>
  validatePack(await packWith([toggle(effect)], cards))
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");

describe("deckBuilderAvailability setting effect (#1443 §1)", () => {
  it("accepts the Fantastic Four shape: named cards, each lift met by one of them", async () => {
    const effect = {
      kind: "deckBuilderAvailability",
      cards: ["x.tiny-pack.03", "x.tiny-pack.04"],
      lift: ["teamUp", "identityTrait"],
    };
    expect(await issues(effect)).toBe("");
    expect(await issues({ kind: "deckBuilderAvailability", lift: ["limitedTo"] })).toBe("");
  });

  it("refuses a bad shape: no lift, an unknown or repeated lift, an empty or repeated card list, a stray field", async () => {
    expect(await issues({ kind: "deckBuilderAvailability" })).toContain("effect.lift must be a non-empty list");
    expect(await issues({ kind: "deckBuilderAvailability", lift: ["all"] })).toContain("effect.lift[0] must be one of");
    expect(await issues({ kind: "deckBuilderAvailability", lift: ["teamUp", "teamUp"] })).toContain("listed twice");
    expect(await issues({ kind: "deckBuilderAvailability", cards: [], lift: ["teamUp"] })).toContain(
      "effect.cards must be a non-empty list",
    );
    expect(await issues({ kind: "deckBuilderAvailability", lift: ["teamUp"], sets: ["a"] })).toContain(
      "effect.sets is not an effect field",
    );
  });

  it("names only the pack's own non-identity player cards, each with a limit it lifts", async () => {
    const lift = ["teamUp", "identityTrait"];
    expect(await issues({ kind: "deckBuilderAvailability", cards: ["x.tiny-pack.99"], lift })).toContain(
      'effect.cards names "x.tiny-pack.99", which is not a player card of this pack',
    );
    // The identity set's own card (02, aspect hero:01a) is not one a setting may open up.
    expect(await issues({ kind: "deckBuilderAvailability", cards: ["x.tiny-pack.02"], lift })).toContain(
      'effect.cards names "x.tiny-pack.02", which is not a player card of this pack',
    );
    expect(
      await issues({ kind: "deckBuilderAvailability", cards: ["x.tiny-pack.03", "x.tiny-pack.07"], lift }),
    ).toContain('effect.cards names "x.tiny-pack.07", which has none of the limits the effect lifts');
  });

  it("refuses a lift none of the covered cards has, and a pack with no player cards to cover", async () => {
    expect(
      await issues({ kind: "deckBuilderAvailability", cards: ["x.tiny-pack.03"], lift: ["teamUp", "limitedTo"] }),
    ).toContain('effect.lift "limitedTo" lifts a limit none of the cards it covers has');
    expect(await issues({ kind: "deckBuilderAvailability", lift: ["teamUp"] }, [])).toContain("it brings none");
  });

  it("is for a toggle only", async () => {
    const choice = {
      id: "c",
      kind: "choice",
      default: "a",
      label: "C",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      effect: { kind: "deckBuilderAvailability", lift: ["teamUp"] },
    };
    const text = validatePack(await packWith([choice], [TEAM_UP])).map((issue) => issue.message);
    expect(text.join("\n")).toContain("effect is only for a toggle");
  });

  it("checks a card's limitedTo shape", async () => {
    const bad = (limitedTo: unknown) =>
      packWith([], [basic("08", { limitedTo })]).then((pack) =>
        validatePack(pack)
          .map((issue) => issue.message)
          .join("\n"),
      );
    expect(await bad({})).toContain("limitedTo must name a campaign or identities");
    expect(await bad({ identities: [] })).toContain("limitedTo.identities must be a non-empty list");
    expect(await bad({ identities: ["a", "a"] })).toContain("listed twice");
    expect(await bad({ campaign: "" })).toContain("limitedTo.campaign must be a campaign id");
    expect(await bad({ campaign: "ff", heroes: ["a"] })).toContain("limitedTo.heroes is not a limitedTo field");
    expect(await bad({ campaign: "ff" })).not.toContain("limitedTo");
  });

  it("names identities by their a code, and a campaign of the pack's own when it brings any", async () => {
    const messagesOf = async (limitedTo: unknown, campaigns?: unknown[]) => {
      const pack = await packWith([], [basic("08", { limitedTo })]);
      return validatePack(campaigns ? { ...pack, campaigns: campaigns as never } : pack)
        .map((issue) => issue.message)
        .join("\n");
    };
    expect(await messagesOf({ identities: ["x.namor-ody.01"] })).toContain(
      'limitedTo.identities names "x.namor-ody.01", which is not a hero identity\'s `a` face code',
    );
    expect(await messagesOf({ identities: ["x.namor-ody.01a"] })).not.toContain("limitedTo");
    // No campaign of its own: another pack's campaign may be named (the FF campaign cards ship apart from the box).
    expect(await messagesOf({ campaign: "ff-campaign" })).not.toContain("limitedTo");
    const own = [{ id: "my-campaign" }];
    expect(await messagesOf({ campaign: "ff-campaign" }, own)).toContain(
      'limitedTo.campaign names "ff-campaign", which is not one of this pack\'s campaigns',
    );
    expect(await messagesOf({ campaign: "my-campaign" }, own)).not.toContain("limitedTo.campaign names");
  });

  it("records a card's limitedTo as the card:limitedTo feature, so an older app refuses the pack", async () => {
    const pack = await packWith([], [LIMITED]);
    const undeclared = {
      ...pack,
      manifest: {
        ...pack.manifest,
        requires: {
          ...pack.manifest.requires,
          dslFeatures: (pack.manifest.requires.dslFeatures ?? []).filter((key) => key !== "card:limitedTo"),
        },
      },
    };
    const text = validatePack(undeclared)
      .map((issue) => issue.message)
      .join("\n");
    expect(text).toContain("card:limitedTo");
  });
});

describe("the lifts a deck gets from the packs' settings (#1443 §1)", () => {
  const cards = [TEAM_UP, FF_ALLY, PSIONIC, LIMITED, PLAIN] as unknown as AnyCard[];
  const setting = toggle({
    kind: "deckBuilderAvailability",
    cards: ["x.tiny-pack.03", "x.tiny-pack.04"],
    lift: ["teamUp", "identityTrait"],
  }) as PackSetting;

  it("reads the limits a card has", () => {
    expect(deckLimitsOf(TEAM_UP)).toEqual(["teamUp"]);
    expect(deckLimitsOf(FF_ALLY)).toEqual(["identityTrait"]);
    expect(deckLimitsOf(LIMITED)).toEqual(["limitedTo"]);
    expect(deckLimitsOf(PLAIN)).toEqual([]);
  });

  it("lifts each named card only from the limits it has, and leaves an unnamed card (PSIONIC) alone", () => {
    expect(deckLiftsOfSetting(setting, { cards })).toEqual({
      "x.tiny-pack.03": ["teamUp"],
      "x.tiny-pack.04": ["identityTrait"],
    });
  });

  it("splits by the player's value, the default when none is saved", () => {
    const pack = { id: "tiny-pack", settings: [setting], cards };
    expect(packDeckLifts([pack], {})).toEqual({
      off: { "x.tiny-pack.03": ["teamUp"], "x.tiny-pack.04": ["identityTrait"] },
    });
    expect(packDeckLifts([pack], { "tiny-pack": { "ff-for-all": true } })).toEqual({
      on: { "x.tiny-pack.03": ["teamUp"], "x.tiny-pack.04": ["identityTrait"] },
    });
    expect(packDeckLifts([{ ...pack, settings: [] }], {})).toBeUndefined();
  });
});
