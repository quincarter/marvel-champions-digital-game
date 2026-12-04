import { PLAYABLE_DEPS, playableStarterDeckSetup, type PlayableScenarioOptions } from "@mc/cards";
import { PLAYABLE_CARDS, identityPrintingChoices, type HeroIdentityCard, type PackManifest } from "@mc/content";
import { createGame, handSize, maxHitPoints, playerId, unscriptedCards, type GameState } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { abilityTest } from "./ability-test.js";
import { tinyPack } from "./fixtures/load.js";
import { campaignGameWithPacks, cardPoolWithPack, gameDepsWithPack, scenarioWithPacks } from "./game.js";
import { sha256Hex } from "./sha256.js";
import { readPackInput, validatePack, type PackInput } from "./validate.js";

/**
 * Issue #1186: a pack declares alternate printings of its identity (`alternatePrintings` on the identity's card
 * record), each with a code of its own that names its scripted abilities, and a deck seats one by name.
 */
const IDENTITY = "x.tiny-pack.01a";
const PRINTING = {
  id: "x.tiny-pack.01f",
  name: "Future Foundation",
  hp: 13,
  hero: {
    faceName: "Test Hero (FF)",
    atk: 1,
    thw: 4,
    def: 1,
    handSize: 4,
    traits: ["FUTURE FOUNDATION"],
    text: { printed: "Hero Action: remove 2 threat.", current: "Hero Action: remove 2 threat." },
    abilities: [{ id: "x.tiny-pack.01f.lab-work" }],
  },
};

/** The tiny pack with `printings` on its identity and the printing's ability scripted under the printing's code. */
async function withPrintings(printings: readonly unknown[]): Promise<PackInput> {
  const pack = await tinyPack();
  const cards = structuredClone(pack.cards) as unknown as Record<string, unknown>[];
  const identity = cards.find((card) => card.id === IDENTITY)!;
  identity.alternatePrintings = printings;
  const abilities = {
    ...pack.abilities,
    "x.tiny-pack.01f.lab-work": pack.abilities["x.tiny-pack.02.test-rally-action"]!,
  };
  return declaring(
    { ...pack, cards: cards as unknown as PackInput["cards"], abilities },
    printings.length > 0 ? ["identity:alternatePrintings"] : [],
  );
}

/** The feature a pack declares once any printing prints its own alter-ego face. */
const ALTER_EGO_KEY = "identity:alternatePrintings.alterEgo";

/** `input` with `keys` added to its manifest's `requires.dslFeatures`, as a build of the changed pack declares them. */
const declaring = (input: PackInput, keys: readonly string[]): PackInput => ({
  ...input,
  manifest: {
    ...input.manifest,
    requires: { ...input.manifest.requires, dslFeatures: [...input.manifest.requires.dslFeatures, ...keys].sort() },
  },
});

/** `input` with English card pictures at these codes, listed in its manifest as a build lists them. */
function withPictures(input: PackInput, codes: readonly string[]): PackInput {
  const files = new Map(input.files);
  const listed = [...input.manifest.files];
  for (const code of codes) {
    const path = `cards/en/${code}.webp`;
    const bytes = new TextEncoder().encode(code);
    files.set(path, bytes);
    listed.push({ path, bytes: bytes.length, sha256: sha256Hex(bytes) });
  }
  listed.sort((a, b) => (a.path < b.path ? -1 : 1));
  const totalBytes = listed.reduce((sum, file) => sum + file.bytes, 0);
  const manifest = { ...input.manifest, languages: { base: "en", available: ["en"] }, files: listed, totalBytes };
  return { ...input, files, manifest } as PackInput;
}

const messages = (input: PackInput): string =>
  validatePack(input)
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");

describe("mod SDK: alternate identity printings", () => {
  it("accepts a printing with its own code and an ability scripted under it, and a traits-only printing", async () => {
    const input = await withPrintings([
      PRINTING,
      { id: "x.tiny-pack.01g", name: "Guardian", hero: { traits: ["GUARDIAN"] } },
    ]);
    expect(messages(input)).toBe("");
    const identity = input.cards.find((card) => card.id === IDENTITY);
    expect(identityPrintingChoices(identity).map((choice) => choice.name)).toEqual([
      "Test Hero",
      "Future Foundation",
      "Guardian",
    ]);
  });

  it("refuses a printing code outside the pack's prefix or already a card's, and a malformed printing", async () => {
    const issues = messages(
      await withPrintings([
        { ...PRINTING, id: "x.other-pack.01f" },
        { id: "x.tiny-pack.02", name: "Clash" },
        { id: "x.tiny-pack.01h", name: "", hero: { handSize: 0 } },
      ]),
    );
    expect(issues).toMatch(/alternate printing code "x\.other-pack\.01f" must be "x\.tiny-pack\.<number>"/);
    expect(issues).toMatch(/alternate printing code "x\.tiny-pack\.02" is already used/);
    expect(issues).toMatch(/needs a name/);
    expect(issues).toMatch(/handSize must be a positive whole number/);
  });

  it("accepts a paired printing (The Thing's 01c hero, 01d alter-ego) with a picture for each face", async () => {
    const paired = {
      id: "x.tiny-pack.01c",
      name: "Guardian",
      hero: { traits: ["GUARDIAN"] },
      alterEgo: { id: "x.tiny-pack.01d" },
    };
    const input = withPictures(declaring(await withPrintings([paired]), [ALTER_EGO_KEY]), [
      "x.tiny-pack.01c",
      "x.tiny-pack.01d",
    ]);
    expect(messages(input)).toBe("");
    const identity = input.cards.find((card) => card.id === IDENTITY) as HeroIdentityCard;
    expect(identityPrintingChoices(identity)[1]!.card.alterEgo).toEqual(identity.alterEgo);
  });

  it("refuses a paired alter-ego code outside the prefix, already used, or missing", async () => {
    const issues = messages(
      await withPrintings([
        { id: "x.tiny-pack.01c", name: "Outside", alterEgo: { id: "x.other-pack.01d" } },
        { id: "x.tiny-pack.01e", name: "Taken", alterEgo: { id: "x.tiny-pack.02" } },
        { id: "x.tiny-pack.01g", name: "Missing", alterEgo: { rec: 3 } },
      ]),
    );
    expect(issues).toMatch(/alternate printing code "x\.other-pack\.01d" must be "x\.tiny-pack\.<number>"/);
    expect(issues).toMatch(/alternate printing code "x\.tiny-pack\.02" is already used/);
    expect(issues).toMatch(/alterEgo needs an id/);
  });

  it("reports a printing's ability nobody scripted as unscripted", async () => {
    const input = await withPrintings([{ ...PRINTING, hero: { abilities: [{ id: "x.tiny-pack.01f.missing" }] } }]);
    expect(messages(input)).toMatch(/ability "x\.tiny-pack\.01f\.missing" is defined by neither/);
  });

  it("seats the printing a deck chose through the pack game builder, and a saved seat sets up the same game", async () => {
    const pack = await withPrintings([PRINTING]);
    const deps = gameDepsWithPack(PLAYABLE_DEPS, pack);
    const options: PlayableScenarioOptions = {
      players: [
        {
          identityCardId: IDENTITY,
          aspects: ["justice"],
          deck: ["x.tiny-pack.02", "x.tiny-pack.02", "x.tiny-pack.02", "01058"],
          identityPrinting: PRINTING.id,
        },
      ],
      seed: 3,
      difficulty: "standard",
    };
    const setUp = (opts: PlayableScenarioOptions): GameState => {
      const config = scenarioWithPacks("rhino", opts, [pack]);
      expect(config.players[0]!.identityPrinting).toBe(PRINTING.id);
      // The tiny pack's precon is a 4-card fixture, not a legal deck; legality is not what this test is about.
      const created = createGame({ ...config, requireLegalDecks: false }, deps);
      if (!created.ok) throw new Error(created.error.message);
      return created.state;
    };
    const state = setUp(options);
    const player = state.players[0]!;
    expect(player.identityPrinting).toBe(PRINTING.id);
    const record = state.cardPool[IDENTITY] as HeroIdentityCard;
    expect(record.hero.abilities.map((ref) => ref.id)).toEqual(["x.tiny-pack.01f.lab-work"]);
    expect(record.hero.traits).toEqual(["FUTURE FOUNDATION"]);
    expect(maxHitPoints(state, player.identity.instanceId, deps)).toBe(13);
    const asHero = {
      ...state,
      players: [{ ...player, identity: { ...player.identity, form: "hero" as const, heroFormIndex: 0 } }],
    };
    expect(handSize(asHero, playerId("p1"), deps)).toBe(4);

    // What a save keeps is the seat (`SessionConfig.players`), as JSON: it rebuilds the same game.
    const saved = JSON.parse(JSON.stringify(options)) as PlayableScenarioOptions;
    expect(setUp(saved)).toEqual(state);
  });
});

describe("mod SDK: printings of an identity the pack does not own (a base-game hero)", () => {
  const SPIDER = "01001a";
  const FF = {
    identityCardId: SPIDER,
    id: "x.tiny-pack.10f",
    name: "Future Foundation",
    hp: 11,
    hero: {
      handSize: 4,
      traits: ["FUTURE FOUNDATION"],
      text: { printed: "Hero Action: remove 2 threat.", current: "Hero Action: remove 2 threat." },
      abilities: [{ id: "x.tiny-pack.10f.lab-work" }],
    },
  };
  async function printingPack(printings: readonly unknown[], scripted = true): Promise<PackInput> {
    const pack = await tinyPack();
    return declaring(
      {
        ...pack,
        printings: printings as NonNullable<PackInput["printings"]>,
        abilities: scripted
          ? { ...pack.abilities, "x.tiny-pack.10f.lab-work": pack.abilities["x.tiny-pack.02.test-rally-action"]! }
          : pack.abilities,
      },
      printings.length > 0 ? ["pack:printings"] : [],
    );
  }

  it("accepts a printing of Spider-Man with its own code and an ability scripted under it", async () => {
    expect(messages(await printingPack([FF]))).toBe("");
  });

  it("refuses a printing of a card that is no identity, a code outside the pack's prefix and bad fields", async () => {
    const issues = messages(
      await printingPack([
        { ...FF, identityCardId: "01005" },
        { ...FF, id: "x.other.10f" },
        { ...FF, id: "x.tiny-pack.11f", hero: { handSize: 0 } },
        { ...FF, id: "x.tiny-pack.01a" },
      ]),
    );
    expect(issues).toMatch(/identityCardId "01005" is not a hero identity/);
    expect(issues).toMatch(/printings\/x\.other\.10f: printing code must be "x\.tiny-pack\.<number>"/);
    expect(issues).toMatch(/handSize must be a positive whole number/);
    expect(issues).toMatch(/printings\/x\.tiny-pack\.01a: printing code is already used/);
    expect(messages(await printingPack("nope" as never))).toMatch(/must be a list of printings/);
  });

  it("files a paired printing's alter-ego picture under its own code, a number no card of the pack has", async () => {
    const paired = { ...FF, alterEgo: { id: "x.tiny-pack.12d", traits: ["FUTURE FOUNDATION"] } };
    const declared = declaring(await printingPack([paired]), [ALTER_EGO_KEY]);
    expect(messages(withPictures(declared, ["x.tiny-pack.10f", "x.tiny-pack.12d"]))).toBe("");
    const bad = { ...FF, alterEgo: { id: "x.other.12d" } };
    expect(messages(await printingPack([bad]))).toMatch(
      /printings\/x\.tiny-pack\.10f: alter-ego printing code "x\.other\.12d" must be "x\.tiny-pack\.<number>"/,
    );
    // Without its alter-ego code, a picture under that number is no card of the pack.
    expect(messages(withPictures(await printingPack([FF]), ["x.tiny-pack.12d"]))).toMatch(
      /"x\.tiny-pack\.12d" is not a card of this pack/,
    );
  });

  it("reports a printing's unscripted ability", async () => {
    expect(messages(await printingPack([FF], false))).toMatch(
      /ability "x\.tiny-pack\.10f\.lab-work" is defined by neither/,
    );
  });

  it("reads the printings file a built pack names", async () => {
    const pack = await tinyPack();
    const manifest = { ...pack.manifest, contents: { ...pack.manifest.contents, printings: "data/printings.json" } };
    const files = new Map(pack.files);
    files.set("data/printings.json", new TextEncoder().encode(JSON.stringify([FF])));
    expect(readPackInput(manifest as PackManifest, files).printings).toEqual([FF]);
  });

  it("merges the printing onto Spider-Man in the pool and seats it, alone or in a campaign game", async () => {
    const pack = await printingPack([FF]);
    const pool = cardPoolWithPack(PLAYABLE_CARDS, pack);
    const spider = pool.find((card) => card.id === SPIDER) as HeroIdentityCard;
    expect(identityPrintingChoices(spider).map((choice) => choice.id)).toEqual([null, FF.id]);

    const deps = gameDepsWithPack(PLAYABLE_DEPS, pack);
    const precon = playableStarterDeckSetup("core-spider-man-justice");
    const seat = {
      identityCardId: SPIDER,
      deck: [...precon.deck] as string[],
      aspects: precon.aspects ?? [],
      identityPrinting: FF.id,
    };
    expect(
      unscriptedCards(
        { identityCardId: precon.identityCardId, aspects: [], cards: [], identityPrinting: FF.id } as never,
        pool,
        deps,
      ),
    ).toEqual([]);
    const config = scenarioWithPacks("rhino", { players: [seat], seed: 5, difficulty: "standard" }, [pack]);
    const created = createGame(config, deps);
    if (!created.ok) throw new Error(created.error.message);
    const state = created.state;
    const record = state.cardPool[SPIDER] as HeroIdentityCard;
    expect(record.hero.traits).toEqual(["FUTURE FOUNDATION"]);
    expect(record.hero.abilities.map((ref) => ref.id)).toEqual(["x.tiny-pack.10f.lab-work"]);
    expect(maxHitPoints(state, state.players[0]!.identity.instanceId, deps)).toBe(11);

    const start = {
      nodeId: "n",
      scenarioId: "rhino",
      input: {
        seed: 5,
        seats: [
          {
            seatNumber: 1,
            identityCardId: SPIDER,
            deck: seat.deck,
            aspects: seat.aspects,
            grantedCardIds: [],
            identityPrinting: FF.id,
          },
        ],
      },
    };
    const campaign = campaignGameWithPacks(start as never, [pack]);
    expect(campaign.players[0]!.identityPrinting).toBe(FF.id);
    expect((campaign.cards.find((card) => card.id === SPIDER) as HeroIdentityCard).alternatePrintings).toHaveLength(1);
  });
});

describe("abilityTest seats an identity printing", () => {
  it("plays the printing's face and stats, named by its code inside the pack", async () => {
    const input = await withPrintings([PRINTING]);
    const t = abilityTest(input, { hero: "01a", identityPrinting: "01f" });
    const player = t.state.players[0]!;
    expect(t.state.instances[player.identity.instanceId]!.cardId).toBe(IDENTITY);
    expect(player.identityPrinting).toBe("x.tiny-pack.01f");
    expect(maxHitPoints(t.state, player.identity.instanceId, t.deps)).toBe(13);
  });

  it("an unknown printing is refused at setup", async () => {
    const input = await withPrintings([PRINTING]);
    expect(() => abilityTest(input, { hero: "01a", identityPrinting: "01z" })).toThrow(/no printing/);
  });
});
