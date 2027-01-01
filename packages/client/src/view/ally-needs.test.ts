import { describe, expect, it } from "vitest";
import { cardId, deckId, type AnyCard, type Deck } from "@mc/content";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { allyNeedLines, allyNeedMark, deckAllyNeedLines } from "./ally-need-words.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { allyNeedsOf } from "./ally-needs.js";

const cardsById = new Map<string, AnyCard>(POOL_CARDS.map((card) => [card.id as string, card]));
const env = { cardsById, abilities: POOL_DEPS.abilities, lang: "en" as const };
const NEBULA = "22001a";
const NAMED: readonly string[] = [NEBULA];

const deck = (identity: string, cards: readonly string[] = [], extra: Partial<Deck> = {}): Deck => ({
  id: deckId("d"),
  name: "Deck",
  identityCardId: cardId(identity),
  aspects: ["justice"],
  cards: cards.map((id) => ({ cardId: cardId(id), quantity: 1 })),
  source: { kind: "userBuilt", createdAt: "2027-01-01T00:00:00Z" },
  poolVersion: "x",
  ...extra,
});
const ally = (id: string): AnyCard => cardsById.get(id)!;
const needs = (id: string, on: Deck) => allyNeedsOf(ally(id), on, env);

describe("allyNeedsOf on the real card pool", () => {
  it("knows the identity used below is a hero", () => {
    for (const id of NAMED) expect(cardsById.get(id)?.type).toBe("hero_identity");
  });

  it.each([
    ["43003", "character", ["X-23"]],
    ["06002", "character", ["Thor", "Odinson"]],
    ["35003", "character", ["Wolverine"]],
    ["60007", "character", ["Daredevil"]],
    ["42002", "identity", ["Angel", "Archangel"]],
    ["25003", "ownCards", ["Valkyrie"]],
    ["30002", "ownCards", ["Spider-Ham"]],
    ["33002", "ownCards", ["Cyclops"]],
    ["51002", "ownCards", ["BLACK PANTHER"]],
    ["34003", "card", ["Phoenix Force"]],
  ])("%s in another hero's deck needs %s %j", (id, kind, names) => {
    expect(needs(id, deck(NEBULA, [id]))).toMatchObject([{ kind, names }]);
  });

  it("is quiet for an ally of the deck's own hero", () => {
    for (const id of ["43003", "06002", "35003", "60007", "42002", "25003", "30002", "33002", "51002", "34003"]) {
      const owner = String((ally(id) as { aspect: string }).aspect).slice("hero:".length);
      expect(needs(id, deck(owner, [id])), id).toEqual([]);
    }
  });

  it("is quiet for allies that work for anyone", () => {
    // Black Cat, Nova Prime, Wong, Wasp, Angel ("ready your identity"), and two aspect allies named after heroes.
    for (const id of ["01002", "17002", "09002", "12002", "41003", "49014", "49015"])
      expect(needs(id, deck(NEBULA, [id])), id).toEqual([]);
  });

  it("is quiet when the hero is the one named, whoever's set the ally is from", () => {
    const jubilee = POOL_CARDS.find((card) => card.type === "hero_identity" && card.name === "Jubilee")!;
    expect(needs("35003", deck(jubilee.id as string, ["35003"]))).toEqual([]);
  });

  it("is quiet when the deck holds an ally of that title", () => {
    const x23 = POOL_CARDS.find((card) => card.type === "ally" && card.name === "X-23")!;
    expect(needs("43003", deck(NEBULA, ["43003", x23.id as string]))).toEqual([]);
  });

  it("says nothing of a card that is not an ally", () => {
    expect(needs("43008", deck(NEBULA, ["43008"]))).toEqual([]);
  });
});

describe("the words", () => {
  it("does not claim more than the deck shows", () => {
    expect(allyNeedLines(ally("43003"), deck(NEBULA), env)).toEqual([
      "Honey Badger looks for X-23, who isn't in this deck. That part of the card works only if X-23 is at the table.",
    ]);
    expect(allyNeedLines(ally("06002"), deck(NEBULA), env)[0]).toContain("looks for Thor or Odinson,");
    expect(allyNeedLines(ally("51002"), deck(NEBULA), env)[0]).toContain("Black Panther cards among your own");
    expect(allyNeedMark(ally("43003"), deck(NEBULA), env)).toBe("Not in this deck: X-23");
    expect(allyNeedMark(ally("01002"), deck(NEBULA), env)).toBeNull();
  });

  it("says it in Spanish", () => {
    useSpanish();
    try {
      expect(allyNeedLines(ally("43003"), deck(NEBULA), { ...env, lang: "es" })).toEqual([
        "Honey Badger busca a X-23, que no está en este mazo. Esa parte de la carta solo funciona si X-23 está en la mesa.",
      ]);
      expect(allyNeedMark(ally("06002"), deck(NEBULA), { ...env, lang: "es" })).toBe(
        "No está en este mazo: Thor u Odinson",
      );
    } finally {
      useEnglish();
    }
  });

  it("covers the deck's allies and Cameo's planned one, once each", () => {
    const planned = deck(NEBULA, ["58031", "06002"], { cameoAlly: cardId("43003") });
    const lines = deckAllyNeedLines(planned, env);
    expect(lines.map((line) => line.split(" looks")[0])).toEqual(["Lady Sif", "Honey Badger"]);
    // Without Cameo in the deck the plan is not shown anywhere, so it says nothing either.
    expect(deckAllyNeedLines(deck(NEBULA, [], { cameoAlly: cardId("43003") }), env)).toEqual([]);
  });

  it("finds exactly these official allies in a deck of none of their heroes", () => {
    const found = POOL_CARDS.filter(
      (card) => card.type === "ally" && allyNeedsOf(card, deck("01001a"), env).length > 0,
    ).map((card) => `${card.id} ${card.name}`);
    expect(found).toMatchInlineSnapshot(`
      [
        "06002 Lady Sif",
        "26003 Vivian",
        "25003 Annabelle Riggs",
        "30002 Captain Americat",
        "31003 VEN#m",
        "32032 Lockheed",
        "33002 Phoenix",
        "34003 Cyclops",
        "35003 Jubilee",
        "42002 Psylocke",
        "43003 Honey Badger",
        "46003 Snow Clone",
        "48002 Daytripper",
        "51002 T'Challa",
        "60007 Elektra",
      ]
    `);
  });
});
