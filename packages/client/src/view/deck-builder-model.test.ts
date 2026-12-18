import { describe, expect, test } from "vitest";
import {
  CORE_CARDS,
  CORE_STARTER_DECKS,
  TRORS_CARDS,
  WAVE1_CARDS,
  cardId,
  deckFromStarterDeck,
  type AnyCard,
  type Deck,
} from "@mc/content";
import {
  addCard,
  aspectCountFor,
  browsablePool,
  foldOutsideAspects,
  outsideAspectMatches,
  packFilterChoices,
  sortPool,
  stepChoice,
  withCycles,
  pickSummaryOf,
  singleChoiceOf,
  togglePick,
  type PackInfo,
  copyNameOf,
  duplicateDeck,
  identityOptions,
  legalityOf,
  newDeck,
  presetAspectsFor,
  removeCard,
  resetToIdentitySet,
  resetToPrecon,
  setAspects,
  setName,
  touch,
} from "./deck-builder-model.js";
import { POOL_CARDS } from "../content/pool.js";

const spiderMan = identityOptions(CORE_CARDS).find((c) => c.name === "Spider-Man")!;
const NOW = "2026-09-13T00:00:00.000Z";
/** A deck with no cards at all, for exercising add/remove on their own. */
const emptyDeck = (): Deck => ({ ...newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW), cards: [] });
/** Spider-Man's identity set as the Core precon prints it, sorted by code. */
const SPIDER_MAN_SIGNATURE = [
  { cardId: "01002", quantity: 1 },
  { cardId: "01003", quantity: 2 },
  { cardId: "01004", quantity: 2 },
  { cardId: "01005", quantity: 3 },
  { cardId: "01006", quantity: 1 },
  { cardId: "01007", quantity: 2 },
  { cardId: "01008", quantity: 2 },
  { cardId: "01009", quantity: 2 },
];

describe("browsablePool and the released Elektra and Iron Fist packs", () => {
  test("Shang-Chi (63015) and Luke Cage (64022) are offered to every hero's builder", () => {
    for (const hero of [spiderMan, identityOptions(POOL_CARDS).find((c) => c.name === "Captain America")!]) {
      const ids = new Set(
        browsablePool(POOL_CARDS, hero, ["justice", "aggression", "leadership", "protection"]).map(
          (c) => c.id as string,
        ),
      );
      expect(ids.has("63015")).toBe(true);
      expect(ids.has("64022")).toBe(true);
    }
    expect(POOL_CARDS.some((c) => (c.id as string) === "63015")).toBe(true);
  });
});

describe("identityOptions", () => {
  test("Elektra and Iron Fist, released from not-ready on 2026-11-25, are offered", () => {
    const ids = identityOptions(POOL_CARDS).map((c) => c.id as string);
    expect(ids).toContain("63001a");
    expect(ids).toContain("64001a");
    expect(ids).toContain("01001a");
  });

  test("every Core hero identity is present, sorted by name", () => {
    const names = identityOptions(CORE_CARDS).map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(names).toContain("Spider-Man");
    expect(names).toContain("Black Panther");
  });

  test("a progressing identity is one hero: Ironheart is listed once, as the version a deck names (#260)", () => {
    const ironhearts = identityOptions(POOL_CARDS).filter((c) => c.name === "Ironheart");
    expect(ironhearts.map((c) => c.id as string)).toEqual(["29001a"]);
  });
});

describe("aspectCountFor", () => {
  test("defaults to 1 when the identity has no deckbuilding override", () => {
    expect(aspectCountFor(spiderMan)).toBe(1);
  });
});

describe("presetAspectsFor (the Tinkerer's Create deck, #1558)", () => {
  const spiderWoman = identityOptions(TRORS_CARDS).find((c) => c.deckbuilding?.aspectCount === 2)!;

  test("keeps the rolled aspects a deck for the hero can choose", () => {
    expect(presetAspectsFor(spiderMan, ["protection"])).toEqual(["protection"]);
    expect(presetAspectsFor(spiderWoman, ["aggression", "justice"])).toEqual(["aggression", "justice"]);
  });

  test("drops what is not a choosable aspect, a repeat, and any past the hero's own count", () => {
    expect(presetAspectsFor(spiderMan, ["basic", "justice", "justice", "leadership"])).toEqual(["justice"]);
    expect(presetAspectsFor(spiderWoman, ["hero", "leadership", "leadership", "pool", "protection"])).toEqual([
      "leadership",
      "pool",
    ]);
  });
});

describe("newDeck / setAspects / setName", () => {
  test("starts with the identity's signature cards at their set quantities, still illegal (no aspect, too few cards)", () => {
    const deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    expect(deck.cards).toEqual(SPIDER_MAN_SIGNATURE);
    const verdict = legalityOf(deck, CORE_CARDS);
    expect(verdict.ok).toBe(false);
    // Nothing is reported missing from the identity set: the builder already put it in.
    if (!verdict.ok) expect(verdict.problems.map((p) => p.code)).not.toContain("identity_set_mismatch");

    const named = setName(deck, "My Deck");
    expect(named.name).toBe("My Deck");

    const withAspect = setAspects(deck, ["justice"]);
    expect(legalityOf(withAspect, CORE_CARDS).ok).toBe(false); // still too few cards
  });
});

describe("outsideAspectMatches", () => {
  test("a justice deck's search for an aggression card finds it, tagged with its aspect", () => {
    const outside = outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text: "ready", type: "event" });
    expect([...outside.keys()].map((c) => c.name)).toEqual(["Get Ready"]);
    expect([...outside.values()]).toEqual([(outside.keys().next().value as { aspect: string }).aspect]);
    expect([...outside.values()]).not.toContain("justice");
    // The legal list still leaves it out: the pool lists it only after the legal matches.
    expect(browsablePool(CORE_CARDS, spiderMan, ["justice"], { text: "ready", type: "event" })).toEqual([]);
  });

  test("leaves out what the deck can hold, and what no deck of this hero could", () => {
    // Basic and chosen-aspect cards are the legal list's; Spider-Man's own cards are offered, not outside.
    const names = (text: string) =>
      [...outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text }).keys()].map((c) => c.name);
    expect(names("energy")).not.toContain("Energy");
    expect(names("web-shooter")).not.toContain("Web-Shooter");
    // An encounter card is nobody's deck card.
    expect(outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text: "rhino" }).size).toBe(0);
  });
});

describe("browsablePool", () => {
  test("basic cards and the chosen aspect's cards are browseable; other aspects are not", () => {
    const pool = browsablePool(CORE_CARDS, spiderMan, ["justice"]);
    expect(pool.some((c) => c.name === "Energy")).toBe(true); // basic
    expect(pool.some((c) => c.name === "For Justice!")).toBe(true); // justice
    expect(pool.some((c) => c.name === "Ready" && c.type === "event")).toBe(false);
    // Spider-Man's own signature cards are browseable regardless of chosen aspect.
    expect(pool.some((c) => c.name === "Web-Shooter")).toBe(true);
  });

  test("an aggression-only card is not browseable for a justice deck", () => {
    const pool = browsablePool(CORE_CARDS, spiderMan, ["justice"]);
    const aggressionOnly = pool.find((c) => "aspect" in c && (c as { aspect: string }).aspect === "aggression");
    expect(aggressionOnly).toBeUndefined();
  });

  test("filters by text, type and cost", () => {
    const pool = browsablePool(CORE_CARDS, spiderMan, ["justice"], { text: "energy" });
    expect(pool.map((c) => c.name)).toEqual(["Energy"]);

    const events = browsablePool(CORE_CARDS, spiderMan, ["justice"], { type: "event" });
    expect(events.every((c) => c.type === "event")).toBe(true);
    expect(events.length).toBeGreaterThan(0);
  });
});

const PACKS: readonly PackInfo[] = [
  { code: "core", name: "Core Set", cycleId: "core", cycleName: "Core" },
  { code: "gob", name: "Green Goblin", cycleId: "wave1", cycleName: "Wave 1" },
];

describe("pack/cycle filter and sort", () => {
  test("pack filter narrows to the chosen packs; cycle filter to the chosen cycles (issue #977)", () => {
    const all = browsablePool(WAVE1_CARDS, spiderMan, ["justice"]);
    const packCode = all[0]!.setCode as string;
    const one = browsablePool(WAVE1_CARDS, spiderMan, ["justice"], { packCodes: [packCode] });
    expect(one.length).toBeGreaterThan(0);
    expect(one.every((c) => c.setCode === packCode)).toBe(true);
    const codes = [...new Set(all.map((c) => c.setCode as string))];
    expect(codes.length).toBeGreaterThan(1);
    const two = browsablePool(WAVE1_CARDS, spiderMan, ["justice"], { packCodes: codes.slice(0, 2) });
    expect(new Set(two.map((c) => c.setCode as string))).toEqual(new Set(codes.slice(0, 2)));
    const cyc = browsablePool(WAVE1_CARDS, spiderMan, ["justice"], { cycleIds: [all[0]!.cycleId as string] });
    expect(cyc.every((c) => c.cycleId === all[0]!.cycleId)).toBe(true);
    expect(browsablePool(WAVE1_CARDS, spiderMan, ["justice"], { packCodes: ["nope"] })).toEqual([]);
    // An empty choice is every pack, as no choice is.
    expect(browsablePool(WAVE1_CARDS, spiderMan, ["justice"], { packCodes: [], cycleIds: [] })).toEqual(all);
  });

  test("a custom pack's cards are in the Custom packs wave, whatever their own cycleId (#1387)", () => {
    const basic = CORE_CARDS.find((c) => "aspect" in c && c.aspect === "basic" && c.type === "event")!;
    const modCard = {
      ...basic,
      id: "x.my-mod.01",
      name: "Mod Card",
      setCode: "my-mod",
      cycleId: "my-mod",
    } as unknown as AnyCard;
    const packs: readonly PackInfo[] = [
      ...PACKS,
      { code: "my-mod", name: "My Mod", cycleId: "custom-packs", cycleName: "Custom packs" },
    ];
    const pool = [...CORE_CARDS, modCard];
    const ids = (filter: Parameters<typeof browsablePool>[3]) =>
      browsablePool(pool, spiderMan, ["justice"], filter, undefined, packs).map((c) => c.id as string);
    expect(ids({ cycleIds: ["core", "custom-packs"] })).toContain("x.my-mod.01");
    expect(ids({ cycleIds: ["core"] })).not.toContain("x.my-mod.01");
    // Without a listing for its pack, a card keeps its own cycleId.
    expect(browsablePool(pool, spiderMan, ["justice"], { cycleIds: ["my-mod"] }).map((c) => c.id)).toEqual([
      "x.my-mod.01",
    ]);
  });

  test("the Hero and Basic toggles hide those cards, with any aspect (issue #977)", () => {
    const aspectOf = (c: AnyCard): string => ("aspect" in c ? (c.aspect as string) : "");
    const all = browsablePool(CORE_CARDS, spiderMan, ["aggression"]);
    expect(all.some((c) => aspectOf(c) === "basic")).toBe(true);
    expect(all.some((c) => aspectOf(c).startsWith("hero:"))).toBe(true);
    const aspectOnly = browsablePool(CORE_CARDS, spiderMan, ["aggression"], { hideHero: true, hideBasic: true });
    expect(aspectOnly.length).toBeGreaterThan(0);
    expect(aspectOnly.every((c) => aspectOf(c) === "aggression")).toBe(true);
    const noBasic = browsablePool(CORE_CARDS, spiderMan, ["aggression"], { hideBasic: true });
    expect(noBasic.some((c) => aspectOf(c).startsWith("hero:"))).toBe(true);
    expect(noBasic.some((c) => aspectOf(c) === "basic")).toBe(false);
    const heroOnly = browsablePool(CORE_CARDS, spiderMan, [], { hideBasic: true });
    expect(heroOnly.length).toBeGreaterThan(0);
    expect(heroOnly.every((c) => aspectOf(c).startsWith("hero:"))).toBe(true);
  });

  test("the Locked packs toggle hides locked packs' cards but never the hero's own (issue #1302)", () => {
    const aspectOf = (c: AnyCard): string => ("aspect" in c ? (c.aspect as string) : "");
    const all = browsablePool(CORE_CARDS, spiderMan, ["aggression"]);
    // The list alone does nothing until the toggle is off, and the toggle alone hides nothing without a list.
    expect(browsablePool(CORE_CARDS, spiderMan, ["aggression"], { lockedPackCodes: ["core"] })).toEqual(all);
    expect(browsablePool(CORE_CARDS, spiderMan, ["aggression"], { hideLocked: true })).toEqual(all);
    const hidden = browsablePool(CORE_CARDS, spiderMan, ["aggression"], {
      hideLocked: true,
      lockedPackCodes: ["core"],
    });
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every((c) => aspectOf(c).startsWith("hero:"))).toBe(true);
    // A card the deck already holds stays, so it can be removed.
    const heldCard = all.find((c) => aspectOf(c) === "aggression")!;
    const withHeld = browsablePool(
      CORE_CARDS,
      spiderMan,
      ["aggression"],
      { hideLocked: true, lockedPackCodes: ["core"] },
      undefined,
      [],
      new Set([heldCard.id as string]),
    );
    expect(withHeld).toContain(heldCard);
    expect(withHeld.filter((c) => !aspectOf(c).startsWith("hero:"))).toEqual([heldCard]);
  });

  test("sorts by name, cost, and pack (release order then numeric collector number)", () => {
    const pool = browsablePool(CORE_CARDS, spiderMan, ["justice"]);
    const byCost = browsablePool(CORE_CARDS, spiderMan, ["justice"], {}, "cost");
    const costs = byCost.map((c) => ("cost" in c ? (c.cost as number) : Infinity));
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(browsablePool(CORE_CARDS, spiderMan, ["justice"], {}, "name")).toEqual(pool);
    const byPack = browsablePool(CORE_CARDS, spiderMan, ["justice"], {}, "pack", PACKS);
    const nums = byPack.map((c) => c.collectorNumber);
    expect(nums).toEqual([...nums].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
    const fake = (name: string, setCode: string, collectorNumber: string) =>
      ({ name, setCode, collectorNumber, type: "event" }) as never;
    const ordered = sortPool([fake("A", "gob", "1"), fake("B", "core", "10"), fake("C", "core", "9")], "pack", PACKS);
    expect(ordered.map((c) => c.name)).toEqual(["C", "B", "A"]);
  });

  test("a text search narrows the list but keeps the chosen sort (issue #531)", () => {
    const costsOf = (cards: readonly AnyCard[]): number[] =>
      cards.map((c) => ("cost" in c && typeof c.cost === "number" ? c.cost : Infinity));
    const byCost = browsablePool(CORE_CARDS, spiderMan, ["justice"], { text: "hero" }, "cost");
    expect(byCost.length).toBeGreaterThan(2);
    expect(costsOf(byCost)).toEqual([...costsOf(byCost)].sort((a, b) => a - b));
    // A ranked search (the scene's worker) only reorders under Match.
    const reversed = new Map(byCost.map((c, i) => [c.id as string, i]));
    expect(
      browsablePool(CORE_CARDS, spiderMan, ["justice"], { text: "hero" }, "cost", [], new Set(), reversed),
    ).toEqual(byCost);
    const byMatch = browsablePool(
      CORE_CARDS,
      spiderMan,
      ["justice"],
      { text: "hero" },
      "match",
      [],
      new Set(),
      reversed,
    );
    expect(byMatch).toEqual([...byCost].reverse());
  });

  test("a secondary key orders the primary's ties, then the name ends them", () => {
    const fake = (name: string, aspect: string, type: string, cost: number) =>
      ({ id: name, name, aspect, type, cost, setCode: "core", collectorNumber: "1" }) as never as AnyCard;
    const cards = [
      fake("Basic Ally", "basic", "ally", 1),
      fake("Justice Event", "justice", "event", 2),
      fake("Hero Upgrade", "hero:spider_man", "upgrade", 3),
      fake("Justice Ally B", "justice", "ally", 3),
      fake("Justice Ally A", "justice", "ally", 3),
      fake("Justice Ally C", "justice", "ally", 0),
    ];
    const names = (sort: Parameters<typeof sortPool>[1]): string[] => sortPool(cards, sort, PACKS).map((c) => c.name);
    expect(names({ primary: "aspect", secondary: "type" })).toEqual([
      "Hero Upgrade",
      "Justice Ally A",
      "Justice Ally B",
      "Justice Ally C",
      "Justice Event",
      "Basic Ally",
    ]);
    expect(names({ primary: "aspect", secondary: "cost" })).toEqual([
      "Hero Upgrade",
      "Justice Ally C",
      "Justice Event",
      "Justice Ally A",
      "Justice Ally B",
      "Basic Ally",
    ]);
    expect(names({ primary: "type", secondary: null })).toEqual([
      "Basic Ally",
      "Justice Ally A",
      "Justice Ally B",
      "Justice Ally C",
      "Justice Event",
      "Hero Upgrade",
    ]);
    // Costless cards tie on cost, so the secondary key and then the name still order them.
    const costless = (name: string, aspect: string) =>
      ({ id: name, name, aspect, type: "resource", setCode: "core", collectorNumber: "1" }) as never as AnyCard;
    const resources = [costless("Zeta", "basic"), costless("Gamma", "justice"), costless("Alpha", "basic")];
    expect(sortPool(resources, { primary: "cost", secondary: "aspect" }, PACKS).map((c) => c.name)).toEqual([
      "Gamma",
      "Alpha",
      "Zeta",
    ]);
    expect(sortPool(resources, "cost", PACKS).map((c) => c.name)).toEqual(["Alpha", "Gamma", "Zeta"]);
    // A secondary equal to the primary adds nothing.
    expect(names({ primary: "cost", secondary: "cost" })).toEqual(names("cost"));
  });

  test("choices list only packs with cards, narrowed by cycle; stepping wraps through All", () => {
    const choices = packFilterChoices(CORE_CARDS, spiderMan, ["justice"], {}, PACKS);
    expect(choices.packs.map((p) => p.id)).toEqual(["core"]);
    expect(choices.cycles.map((c) => c.id)).toEqual(["core"]);
    expect(stepChoice(choices.packs, null, 1)).toBe("core");
    expect(stepChoice(choices.packs, "core", 1)).toBeNull();
    expect(stepChoice(choices.packs, null, -1)).toBe("core");
    // A pack outside every chosen wave stays picked (PR #980 review): the two narrow together.
    expect(withCycles({ packCodes: ["core"] }, ["wave1"])).toEqual({ packCodes: ["core"], cycleIds: ["wave1"] });
    expect(browsablePool(CORE_CARDS, spiderMan, ["justice"], withCycles({ packCodes: ["core"] }, ["wave1"]))).toEqual(
      [],
    );
    expect(withCycles({ packCodes: ["core"], cycleIds: ["wave1"] }, [])).toEqual({
      packCodes: ["core"],
      cycleIds: null,
    });
    expect(choices.packs[0]!.group).toBe("Core");
  });

  test("the pack and wave buttons' words, the stepper's start and a toggle (issue #977)", () => {
    const names = new Map([
      ["core", "Core Set"],
      ["gob", "Green Goblin"],
    ]);
    const several = (count: number): string => `${count} packs`;
    expect(pickSummaryOf(null, names, "All packs", several)).toBe("All packs");
    expect(pickSummaryOf([], names, "All packs", several)).toBe("All packs");
    expect(pickSummaryOf(["gob"], names, "All packs", several)).toBe("Green Goblin");
    expect(pickSummaryOf(["core", "gob"], names, "All packs", several)).toBe("2 packs");
    expect(singleChoiceOf(["gob"])).toBe("gob");
    expect(singleChoiceOf(["core", "gob"])).toBeNull();
    expect(singleChoiceOf(null)).toBeNull();
    expect(togglePick(null, "core")).toEqual(["core"]);
    expect(togglePick(["core"], "gob")).toEqual(["core", "gob"]);
    expect(togglePick(["core", "gob"], "core")).toEqual(["gob"]);
  });
});

describe("wave 1 (PLAN.md Phase 7)", () => {
  test("identityOptions includes the wave 1 heroes alongside Core's", () => {
    const names = identityOptions(WAVE1_CARDS).map((c) => c.name);
    expect(names).toContain("Doctor Strange");
    expect(names).toContain("Captain America");
    expect(names).toContain("Spider-Man");
  });

  test("a basic card reprinted across several wave 1 packs (Energy) appears once, not once per printing", () => {
    const capIdentity = identityOptions(WAVE1_CARDS).find((c) => c.name === "Captain America")!;
    const pool = browsablePool(WAVE1_CARDS, capIdentity, ["leadership"]);
    const energyRows = pool.filter((c) => c.name === "Energy");
    expect(energyRows).toHaveLength(1);
    // The Core printing wins (pool is Core-first) so it matches what an existing Core deck already uses.
    const coreEnergy = CORE_CARDS.find((c) => c.name === "Energy");
    expect(energyRows[0]!.id).toBe(coreEnergy!.id);
  });

  test("Doctor Strange's Invocation cards never appear in the browsable pool — they come from his identity's separateDecks, not a deck list", () => {
    const drStrange = identityOptions(WAVE1_CARDS).find((c) => c.name === "Doctor Strange")!;
    expect(drStrange.separateDecks?.length).toBeGreaterThan(0);
    const invocationNames = new Set((drStrange.separateDecks ?? []).flatMap((d) => d.cards.map((c) => c.cardId)));
    const pool = browsablePool(WAVE1_CARDS, drStrange, ["protection"]);
    for (const card of pool) expect(invocationNames.has(card.id)).toBe(false);
    expect(pool.length).toBeGreaterThan(0);
  });

  test('a campaign-specific card (specificTo.kind === "campaign") never appears in the browsable pool, campaign or not — only a campaign grant can add it (MC10 p. 3)', () => {
    const hawkeye = identityOptions(TRORS_CARDS).find((c) => c.name === "Hawkeye")!;
    const adrenalStims = TRORS_CARDS.find((c) => c.name === "Adrenal Stims")!;
    expect("specificTo" in adrenalStims && adrenalStims.specificTo?.kind).toBe("campaign");
    // basic aspect — would otherwise be browseable regardless of chosen aspect.
    const pool = browsablePool(TRORS_CARDS, hawkeye, ["leadership"]);
    expect(pool.some((card) => card.id === adrenalStims.id)).toBe(false);
    // Ordinary basic cards are unaffected by the filter.
    expect(pool.some((card) => card.name === "Energy")).toBe(true);
  });
});

describe("addCard / removeCard", () => {
  test("adding a new card starts it at quantity 1; adding again increments", () => {
    let deck = emptyDeck();
    deck = addCard(deck, cardId("01088")); // Energy
    expect(deck.cards).toEqual([{ cardId: "01088", quantity: 1 }]);
    deck = addCard(deck, cardId("01088"));
    expect(deck.cards).toEqual([{ cardId: "01088", quantity: 2 }]);
  });

  test("removing below 1 drops the line entirely rather than going negative", () => {
    let deck = emptyDeck();
    deck = addCard(deck, cardId("01088"));
    deck = removeCard(deck, cardId("01088"));
    expect(deck.cards).toEqual([]);
    deck = removeCard(deck, cardId("01088"));
    expect(deck.cards).toEqual([]);
  });
});

describe("resetToIdentitySet", () => {
  test("drops every added card, keeping only the identity's signature set and everything else about the deck", () => {
    let deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    deck = setAspects(deck, ["justice"]);
    deck = addCard(deck, cardId("01088")); // Energy — not part of the signature set
    const cleared = resetToIdentitySet(deck, spiderMan, CORE_CARDS);
    expect(cleared.cards).toEqual(SPIDER_MAN_SIGNATURE);
    expect(cleared.id).toBe(deck.id);
    expect(cleared.aspects).toEqual(["justice"]); // aspect choice survives a Clear
  });
});

describe("resetToPrecon", () => {
  test("resets aspects and cards to the identity's real precon, keeping the deck's own id/name", () => {
    let deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    deck = setName(deck, "My Spider-Man");
    deck = setAspects(deck, ["aggression"]); // the wrong aspect on purpose — Preconstructed should overwrite it
    deck = addCard(deck, cardId("01088"));

    const reset = resetToPrecon(deck, spiderMan, CORE_STARTER_DECKS)!;
    expect(reset).not.toBeNull();
    expect(reset.id).toBe(deck.id);
    expect(reset.name).toBe("My Spider-Man");

    const starter = CORE_STARTER_DECKS.find((s) => (s.identityCardId as string) === (spiderMan.id as string))!;
    const precon = deckFromStarterDeck(starter, "poolv1");
    expect(reset.aspects).toEqual(precon.aspects);
    expect(reset.cards).toEqual(precon.cards);
    expect(legalityOf(reset, CORE_CARDS)).toEqual({ ok: true });
  });

  test("null when the identity has no published precon in the given list", () => {
    const deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    expect(resetToPrecon(deck, spiderMan, [])).toBeNull();
  });
});

describe("touch", () => {
  test("stamps updatedAt without touching anything else", () => {
    const deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    const later = "2026-09-14T00:00:00.000Z";
    const touched = touch(deck, later);
    expect(touched.updatedAt).toBe(later);
    expect({ ...touched, updatedAt: deck.updatedAt }).toEqual(deck);
  });
});

describe("duplicateDeck", () => {
  test("copies identity, aspects and cards under a new id, name and userBuilt source", () => {
    let deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    deck = setName(deck, "My Spider-Man");
    deck = setAspects(deck, ["justice"]);
    deck = addCard(deck, cardId("01088"));

    const later = "2026-09-15T00:00:00.000Z";
    const copy = duplicateDeck(deck, "id-2", later);
    expect(copy.id).toBe("id-2");
    expect(copy.name).toBe("My Spider-Man (copy)");
    expect(copy.identityCardId).toBe(deck.identityCardId);
    expect(copy.aspects).toEqual(deck.aspects);
    expect(copy.cards).toEqual(deck.cards);
    expect(copy.poolVersion).toBe(deck.poolVersion);
    expect(copy.source).toEqual({ kind: "userBuilt", createdAt: later });
    expect(copy.updatedAt).toBe(later);
  });

  test("duplicating a precon produces an editable userBuilt deck, not a second precon", () => {
    const starter = CORE_STARTER_DECKS.find((s) => (s.identityCardId as string) === (spiderMan.id as string))!;
    const precon = deckFromStarterDeck(starter, "poolv1");
    const copy = duplicateDeck(precon, "id-3", NOW);
    expect(copy.source.kind).toBe("userBuilt");
    expect(copy.cards).toEqual(precon.cards);
  });
});

describe("copyNameOf: repeated Duplicate numbers the copies", () => {
  test("the first copy is '(copy)', then '(copy 2)', '(copy 3)', never '(copy) (copy)'", () => {
    expect(copyNameOf("Deck")).toBe("Deck (copy)");
    expect(copyNameOf("Deck (copy)")).toBe("Deck (copy 2)");
    expect(copyNameOf("Deck (copy 2)")).toBe("Deck (copy 3)");
    expect(copyNameOf("Deck (copy 9)")).toBe("Deck (copy 10)");
  });

  test("duplicating the original again skips the names the player already has", () => {
    expect(copyNameOf("Deck", ["Deck", "Deck (copy)"])).toBe("Deck (copy 2)");
    expect(copyNameOf("Deck", ["Deck (copy)", "Deck (copy 2)"])).toBe("Deck (copy 3)");
    expect(copyNameOf("Deck (copy)", ["Deck", "Deck (copy)", "Deck (copy 2)"])).toBe("Deck (copy 3)");
    expect(copyNameOf("Deck", ["DECK (COPY)"])).toBe("Deck (copy 2)");
  });

  test("duplicateDeck over and over keeps one suffix", () => {
    let deck = setName(newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW), "Deck");
    const names = [deck.name];
    for (let i = 2; i <= 4; i++) {
      deck = duplicateDeck(deck, `id-${i}`, NOW, names);
      names.push(deck.name);
    }
    expect(names).toEqual(["Deck", "Deck (copy)", "Deck (copy 2)", "Deck (copy 3)"]);
  });
});

describe("legalityOf", () => {
  test("building the real Spider-Man precon from a new deck ends up legal", () => {
    let deck = newDeck(spiderMan, CORE_CARDS, "id-1", "poolv1", NOW);
    deck = setAspects(deck, ["justice"]);
    // The precon's Justice and basic cards, added one copy at a time through the builder's own
    // ops. The signature cards are already in the new deck.
    const precon: readonly [string, number][] = [
      ["01058", 1],
      ["01059", 1],
      ["01060", 2],
      ["01061", 2],
      ["01062", 2],
      ["01063", 2],
      ["01064", 2],
      ["01065", 2],
      ["01083", 1],
      ["01084", 1],
      ["01085", 1],
      ["01086", 1],
      ["01087", 1],
      ["01088", 1],
      ["01089", 1],
      ["01090", 1],
      ["01091", 1],
      ["01092", 1],
      ["01093", 1],
    ];
    for (const [code, qty] of precon) {
      for (let i = 0; i < qty; i++) deck = addCard(deck, cardId(code));
    }
    const verdict = legalityOf(deck, CORE_CARDS);
    expect(verdict).toEqual({ ok: true });
  });
});

describe("foldOutsideAspects", () => {
  test("a held card the aspect change made illegal comes up in both lists but is listed once, marked outside", () => {
    // Spider-Man holds an Aggression card, then the deck switches to Justice: browsablePool keeps the held card.
    const [outsideCard, aspect] = [
      ...outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text: "ready", type: "event" }),
    ][0]!;
    const folded = foldOutsideAspects([outsideCard], [[outsideCard, aspect]]);
    expect(folded.cards.map((c) => c.id)).toEqual([outsideCard.id]);
    expect([...folded.aspects]).toEqual([[outsideCard.id, aspect]]);
  });

  test("a reprint of the held card under another id is folded into the held printing", () => {
    const [card, aspect] = [
      ...outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text: "ready", type: "event" }),
    ][0]!;
    const reprint = { ...card, id: "99999z" } as typeof card;
    const folded = foldOutsideAspects([card], [[reprint, aspect]]);
    expect(folded.cards).toHaveLength(1);
    expect(folded.cards[0]!.id).toBe(card.id);
    expect(folded.aspects.has(card.id as string)).toBe(true);
    expect(folded.aspects.has("99999z")).toBe(false);
  });

  test("outside cards the deck does not hold are appended once each after the legal ones", () => {
    const [card, aspect] = [
      ...outsideAspectMatches(CORE_CARDS, spiderMan, ["justice"], { text: "ready", type: "event" }),
    ][0]!;
    const folded = foldOutsideAspects(
      [],
      [
        [card, aspect],
        [card, aspect],
      ],
    );
    expect(folded.cards).toHaveLength(1);
  });
});
