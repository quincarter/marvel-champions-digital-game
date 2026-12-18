import { describe, expect, test } from "vitest";
import type { DeckOption } from "./deck-list-model.js";
import {
  randomHeroCandidatesOf,
  randomHeroDeck,
  searchPending,
  takeableHeroesOf,
  tinkererAspects,
  tinkererCombos,
  tinkererDeck,
  tinkererRoll,
  type RandomHeroCandidate,
} from "./hero-random.js";

const option = (
  id: string,
  identity: string,
  extra: { seatable?: boolean; aspects?: string[]; kind?: string } = {},
): DeckOption =>
  ({
    deck: {
      id,
      identityCardId: identity,
      aspects: extra.aspects ?? ["justice"],
      source: { kind: extra.kind ?? "precon" },
    },
    seatable: extra.seatable ?? true,
  }) as unknown as DeckOption;

const none = (): string | null => null;
const ids = (list: readonly RandomHeroCandidate[]): string[] => list.map((c) => c.deckId);

describe("randomHeroCandidatesOf", () => {
  const all = [option("a", "A"), option("b", "B"), option("c", "C")];

  test("everything takeable and shown is a candidate", () => {
    expect(ids(randomHeroCandidatesOf(all, none, { text: "" }, null, undefined))).toEqual(["a", "b", "c"]);
  });

  test("a deck that is not seatable (a not-ready pack's hero, an illegal deck) is never a candidate", () => {
    const decks = [option("a", "A"), option("elektra", "E", { seatable: false })];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "" }, null, undefined))).toEqual(["a"]);
  });

  test("a deck blocked at this seat (seated elsewhere, locked) is never a candidate", () => {
    const blocked = (id: string) => (id === "b" ? "AT THE TABLE" : null);
    expect(ids(randomHeroCandidatesOf(all, blocked, { text: "" }, null, undefined))).toEqual(["a", "c"]);
  });

  test("the aspect, source and playable-now chips narrow the candidates", () => {
    const decks = [
      option("a", "A", { aspects: ["justice"] }),
      option("b", "B", { aspects: ["aggression"] }),
      option("c", "C", { aspects: ["justice"], kind: "userBuilt" }),
    ];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "", aspect: "justice" }, null, undefined))).toEqual([
      "a",
      "c",
    ]);
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "", source: "userBuilt" }, null, undefined))).toEqual(["c"]);
    // Blocked decks are already out, so playable-now changes nothing more here.
    const blocked = (id: string) => (id === "a" ? "x" : null);
    expect(ids(randomHeroCandidatesOf(decks, blocked, { text: "", playableOnly: true }, null, undefined))).toEqual([
      "b",
      "c",
    ]);
  });

  test("a search keeps only the decks it ranked", () => {
    const ranking = new Map([["b", 1]]);
    expect(ids(randomHeroCandidatesOf(all, none, { text: "b" }, ranking, undefined, "b"))).toEqual(["b"]);
  });

  test("the Random hero setting narrows to precons or to everything else, and Any leaves the list alone (#1135)", () => {
    const decks = [
      option("a", "A"),
      option("b", "B", { kind: "userBuilt" }),
      option("community:1", "C", { kind: "imported" }),
    ];
    const from = (setting: "any" | "precon" | "built" | "build") =>
      ids(randomHeroCandidatesOf(decks, none, { text: "" }, null, undefined, null, setting));
    expect(from("any")).toEqual(["a", "b", "community:1"]);
    expect(from("precon")).toEqual(["a"]);
    expect(from("built")).toEqual(["b", "community:1"]);
    // Built: only the Your decks list (built and imported), never the community decks.
    expect(from("build")).toEqual(["b"]);
  });

  // Code review on #916: the text changes before the search worker answers for it.
  test("before the worker answers a first search, Random offers nothing", () => {
    expect(searchPending({ text: "spi" }, null)).toBe(true);
    expect(randomHeroCandidatesOf(all, none, { text: "spi" }, null, undefined, null)).toEqual([]);
  });

  test("switching to another query keeps Random waiting until that query's ranking arrives", () => {
    const forB = new Map([["b", 1]]);
    // The field now reads "c", but the ranking still answers "b".
    expect(searchPending({ text: "c" }, "b")).toBe(true);
    expect(randomHeroCandidatesOf(all, none, { text: "c" }, forB, undefined, "b")).toEqual([]);
    // Then "c" is answered.
    const forC = new Map([["c", 1]]);
    expect(searchPending({ text: "c" }, "c")).toBe(false);
    expect(ids(randomHeroCandidatesOf(all, none, { text: "c" }, forC, undefined, "c"))).toEqual(["c"]);
  });

  test("an empty field is never a pending search", () => {
    expect(searchPending({ text: "" }, null)).toBe(false);
    expect(searchPending({ text: "  " }, "spi")).toBe(false);
  });

  // Code review on #916: Random sees every tested deck the roster shows; only Recommended keeps them out of its row.
  test("tested community decks are candidates wherever the roster shows them", () => {
    const decks = [option("a", "A"), option("community:1", "A", { kind: "imported" })];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "" }, null, undefined))).toEqual(["a", "community:1"]);
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "", source: "tested" }, null, undefined))).toEqual([
      "community:1",
    ]);
  });

  test("under Built, a roster of only tested decks still gives Random candidates", () => {
    const decks = [option("a", "A"), option("community:1", "B", { kind: "imported" })];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "", source: "userBuilt" }, null, undefined))).toEqual([
      "community:1",
    ]);
  });

  test("under Built, a mixed roster offers the user's decks and the tested ones", () => {
    const decks = [
      option("a", "A"),
      option("mine", "B", { kind: "userBuilt" }),
      option("community:1", "C", { kind: "imported" }),
    ];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "", source: "userBuilt" }, null, undefined))).toEqual([
      "mine",
      "community:1",
    ]);
  });

  test("the active seat's own hero, under any of its decks, is left out so a press changes it", () => {
    const decks = [option("a1", "A"), option("a2", "A", { kind: "userBuilt" }), option("b", "B")];
    expect(ids(randomHeroCandidatesOf(decks, none, { text: "" }, null, "A"))).toEqual(["b"]);
  });

  test("nothing qualifying gives no candidates, and Random seats nothing", () => {
    const candidates = randomHeroCandidatesOf([option("a", "A")], none, { text: "" }, null, "A");
    expect(candidates).toEqual([]);
    expect(randomHeroDeck(candidates, () => 0)).toBeNull();
  });
});

describe("takeableHeroesOf", () => {
  test("for Recommended, a tested community deck counts only while the list is narrowed to TESTED", () => {
    const decks = [option("a", "A"), option("community:1", "A", { kind: "imported" })];
    expect(takeableHeroesOf(decks, none, { text: "" }, null).map((e) => e.option.deck.id)).toEqual(["a"]);
    expect(takeableHeroesOf(decks, none, { text: "", source: "tested" }, null).map((e) => e.option.deck.id)).toEqual([
      "a",
      "community:1",
    ]);
  });

  test("keeps the deck a search or chip hides, flagged not shown, for Recommended to weigh", () => {
    const decks = [option("a", "A", { aspects: ["justice"] }), option("b", "B", { aspects: ["aggression"] })];
    const list = takeableHeroesOf(decks, none, { text: "", aspect: "justice" }, null);
    expect(list.map((e) => [e.option.deck.id, e.shown])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });
});

const deck = (
  deckId: string,
  identityCardId: string,
  precon = true,
  aspects: readonly string[] = ["justice"],
): RandomHeroCandidate => ({
  deckId,
  identityCardId,
  precon,
  aspects,
});

describe("randomHeroDeck", () => {
  test("nothing on offer picks nothing", () => {
    expect(randomHeroDeck([], () => 0.5)).toBeNull();
  });

  test("picks a hero by the random value and never one outside the candidates", () => {
    const candidates = [deck("a", "A"), deck("b", "B"), deck("c", "C")];
    expect(randomHeroDeck(candidates, () => 0)).toBe("a");
    expect(randomHeroDeck(candidates, () => 0.5)).toBe("b");
    expect(randomHeroDeck(candidates, () => 0.999999)).toBe("c");
    for (let i = 0; i < 30; i++) expect(["a", "b", "c"]).toContain(randomHeroDeck(candidates, Math.random));
  });

  test("a value of exactly 1 (a bad source) still lands on a candidate", () => {
    expect(randomHeroDeck([deck("a", "A"), deck("b", "B")], () => 1)).toBe("b");
  });

  test("a hero with many decks is no likelier than one with a single deck", () => {
    const candidates = [deck("a1", "A"), deck("a2", "A"), deck("a3", "A"), deck("b", "B")];
    expect(randomHeroDeck(candidates, () => 0.6)).toBe("b");
  });

  test("a hero's precon is seated in preference to its other decks", () => {
    const candidates = [deck("mine", "A", false), deck("precon", "A", true), deck("other", "A", false)];
    expect(randomHeroDeck(candidates, () => 0.9)).toBe("precon");
  });

  test("a hero with only its own decks seats one of them", () => {
    const candidates = [deck("mine", "A", false), deck("other", "A", false)];
    expect(randomHeroDeck(candidates, () => 0)).toBe("mine");
    expect(randomHeroDeck(candidates, () => 0.9)).toBe("other");
  });
});

/** A source that answers `values` in turn, then the last one again. */
const seq =
  (...values: number[]) =>
  (): number =>
    values.length > 1 ? values.shift()! : values[0]!;

const FOUR = ["aggression", "justice", "leadership", "protection"] as const;
const FIVE = [...FOUR, "pool"] as const;

describe("tinkererAspects", () => {
  test("draws as many different aspects as the identity chooses, in the choosable order", () => {
    expect(tinkererAspects(1, FIVE, null, () => 0)).toEqual(["aggression"]);
    expect(tinkererAspects(1, FIVE, null, () => 0.999)).toEqual(["pool"]);
    // Spider-Woman's two: never the same aspect twice.
    for (let i = 0; i < 40; i++) {
      const two = tinkererAspects(2, FIVE, null, Math.random)!;
      expect(two).toHaveLength(2);
      expect(new Set(two).size).toBe(2);
    }
    // Adam Warlock's four, from the four classic aspects: all of them.
    expect(tinkererAspects(4, FOUR, null, Math.random)).toEqual([...FOUR]);
  });

  test("the roster's aspect chip is always among them", () => {
    for (let i = 0; i < 20; i++) expect(tinkererAspects(1, FIVE, "protection", Math.random)).toEqual(["protection"]);
    for (let i = 0; i < 20; i++) expect(tinkererAspects(2, FIVE, "leadership", Math.random)).toContain("leadership");
  });

  test("no combination when the identity chooses more aspects than there are, or the chip's aspect cannot be chosen", () => {
    expect(tinkererAspects(5, FOUR, null, () => 0)).toBeNull();
    expect(tinkererAspects(1, FOUR, "pool", () => 0)).toBeNull();
  });
});

describe("tinkererRoll", () => {
  const one = (): number => 1;

  test("rolls a hero and an aspect, and lists only that hero's decks for exactly that aspect", () => {
    const candidates = [
      deck("storm-pro", "STORM", true, ["protection"]),
      deck("storm-just", "STORM", false, ["justice"]),
      deck("cap", "CAP", true, ["leadership"]),
    ];
    // Hero 0 of [STORM, CAP], then Protection (index 3 of the four).
    expect(tinkererRoll(candidates, one, FOUR, null, seq(0, 0.8))).toEqual({
      identityCardId: "STORM",
      aspects: ["protection"],
      deckIds: ["storm-pro"],
      onlyChoice: false,
    });
  });

  test("a combination the player has no deck for still rolls, with no decks", () => {
    const candidates = [deck("storm-just", "STORM", true, ["justice"])];
    expect(tinkererRoll(candidates, one, FOUR, null, seq(0, 0))).toEqual({
      identityCardId: "STORM",
      aspects: ["aggression"],
      deckIds: [],
      onlyChoice: false,
    });
  });

  test("a two-aspect identity matches a deck with both aspects in any order, never one with only one of them", () => {
    const candidates = [
      deck("sw-a", "SW", false, ["justice", "aggression"]),
      deck("sw-b", "SW", false, ["aggression"]),
      deck("sw-c", "SW", false, ["aggression", "justice", "leadership"]),
    ];
    const roll = tinkererRoll(candidates, (id) => (id === "SW" ? 2 : 1), FOUR, null, seq(0, 0, 0))!;
    expect(roll.aspects).toEqual(["aggression", "justice"]);
    expect(roll.deckIds).toEqual(["sw-a"]);
  });

  test("each hero is equally likely however many decks it has", () => {
    const candidates = [deck("a1", "A"), deck("a2", "A"), deck("a3", "A"), deck("b", "B")];
    expect(tinkererRoll(candidates, one, FOUR, null, seq(0.6, 0))!.identityCardId).toBe("B");
  });

  test("a hero no legal combination fits is never rolled, and none at all rolls nothing", () => {
    const candidates = [deck("a", "A"), deck("b", "B")];
    const count = (id: string): number => (id === "A" ? 5 : 1);
    for (let i = 0; i < 20; i++)
      expect(tinkererRoll(candidates, count, FOUR, null, Math.random)!.identityCardId).toBe("B");
    expect(tinkererRoll([deck("a", "A")], count, FOUR, null, Math.random)).toBeNull();
    expect(tinkererRoll([], one, FOUR, null, Math.random)).toBeNull();
  });

  test("with the aspect chip set, the roll is in that aspect", () => {
    const candidates = [deck("a", "A", true, ["justice"]), deck("a-pro", "A", false, ["protection"])];
    expect(tinkererRoll(candidates, one, FOUR, "protection", Math.random)).toEqual({
      identityCardId: "A",
      aspects: ["protection"],
      deckIds: ["a-pro"],
      onlyChoice: false,
    });
  });

  test("a reroll never gives the roll it replaces while anything else is allowed", () => {
    const avoid = { identityCardId: "A", aspects: ["justice"] };
    // A single hero: the other three aspects only, whatever the dice say.
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const roll = tinkererRoll([deck("a", "A")], one, FOUR, null, () => r, avoid)!;
      expect(roll.identityCardId).toBe("A");
      expect(roll.aspects).not.toEqual(["justice"]);
      expect(roll.onlyChoice).toBe(false);
    }
    // Only one aspect allowed (the chip): another hero comes up instead.
    const twoHeroes = [deck("a", "A", true, ["justice"]), deck("b", "B", true, ["justice"])];
    for (const r of [0, 0.99])
      expect(tinkererRoll(twoHeroes, one, FOUR, "justice", () => r, avoid)).toEqual({
        identityCardId: "B",
        aspects: ["justice"],
        deckIds: ["b"],
        onlyChoice: false,
      });
    // Spider-Woman's two, with the chip: the three other pairs with Justice.
    const sw = { identityCardId: "SW", aspects: ["justice", "aggression"] };
    for (const r of [0, 0.5, 0.99]) {
      const roll = tinkererRoll(
        [deck("sw", "SW")],
        () => 2,
        FOUR,
        "justice",
        () => r,
        sw,
      )!;
      expect(roll.aspects).toContain("justice");
      expect(roll.aspects).not.toEqual(["aggression", "justice"]);
    }
  });

  test("a reroll with nothing else allowed gives the same roll back, marked as the only choice", () => {
    const avoid = { identityCardId: "A", aspects: ["justice"] };
    expect(tinkererRoll([deck("a", "A", true, ["justice"])], one, FOUR, "justice", Math.random, avoid)).toEqual({
      identityCardId: "A",
      aspects: ["justice"],
      deckIds: ["a"],
      onlyChoice: true,
    });
  });

  test("tinkererCombos lists every legal combination with the chip's aspect", () => {
    expect(tinkererCombos(1, FOUR, null)).toEqual([["aggression"], ["justice"], ["leadership"], ["protection"]]);
    expect(tinkererCombos(2, FOUR, "justice")).toEqual([
      ["aggression", "justice"],
      ["justice", "leadership"],
      ["justice", "protection"],
    ]);
    expect(tinkererCombos(4, FIVE, null)).toHaveLength(5);
    expect(tinkererCombos(5, FOUR, null)).toEqual([]);
  });

  test("tinkererDeck takes one of several matching decks, and nothing from none", () => {
    expect(tinkererDeck(["x", "y"], () => 0)).toBe("x");
    expect(tinkererDeck(["x", "y"], () => 0.9)).toBe("y");
    expect(tinkererDeck([], () => 0)).toBeNull();
  });
});

describe("randomHeroCandidatesOf under Tinkerer", () => {
  test("offers every takeable deck, as Any does, with each deck's aspects", () => {
    const decks = [option("a", "A", { aspects: ["leadership"] }), option("b", "B", { kind: "userBuilt" })];
    const list = randomHeroCandidatesOf(decks, none, { text: "" }, null, undefined, null, "tinkerer");
    expect(list.map((c) => [c.deckId, c.aspects])).toEqual([
      ["a", ["leadership"]],
      ["b", ["justice"]],
    ]);
  });
});
