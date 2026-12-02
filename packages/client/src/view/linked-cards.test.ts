import { describe, expect, test } from "vitest";
import { artLanguageNow } from "../art/art-source.js";
import { localizedLabelOf } from "./card-text.js";
import { POOL_CARDS } from "../content/pool.js";
import { bringsIndexFor, bringsIndexOf, bringsLineOf, isLinkedCard, linkedCardsOf } from "./linked-cards.js";

const named = (name: string) => POOL_CARDS.find((card) => card.name === name)!;

describe("linked cards (#1135)", () => {
  test("a card brings the linked cards whose parentheses name it", () => {
    const doubleCross = named("Double-Cross");
    const { brings, broughtBy } = linkedCardsOf(doubleCross, POOL_CARDS);
    expect(brings.length).toBeGreaterThan(0);
    expect(brings.every(isLinkedCard)).toBe(true);
    expect(broughtBy).toEqual([]);
  });

  test("a linked card names the card that brings it, and brings nothing", () => {
    const doubleCross = named("Double-Cross");
    const linked = linkedCardsOf(doubleCross, POOL_CARDS).brings[0]!;
    const back = linkedCardsOf(linked, POOL_CARDS);
    expect(back.broughtBy.map((card) => card.id)).toContain(doubleCross.id);
    expect(back.brings).toEqual([]);
  });

  test("the index agrees with the per-card read", () => {
    const index = bringsIndexOf(POOL_CARDS);
    const doubleCross = named("Double-Cross");
    expect(index.get(doubleCross.id as string)?.map((c) => c.id)).toEqual(
      linkedCardsOf(doubleCross, POOL_CARDS).brings.map((c) => c.id),
    );
  });

  test("a card with no link has nothing to say", () => {
    const plain = POOL_CARDS.find(
      (card) => card.type === "event" && !isLinkedCard(card) && !bringsIndexOf(POOL_CARDS).has(card.id as string),
    )!;
    expect(linkedCardsOf(plain, POOL_CARDS)).toEqual({ brings: [], broughtBy: [] });
  });

  test("the pool row line names each linked card once, localized, in data order", () => {
    const doubleCross = named("Double-Cross");
    const brings = bringsIndexFor(new Map(POOL_CARDS.map((card) => [card.id as string, card]))).get(
      doubleCross.id as string,
    )!;
    const line = bringsLineOf(brings);
    expect(line.startsWith("Brings: ")).toBe(true);
    const names = line.slice("Brings: ".length).split(", ");
    expect(names).toEqual([...new Set(brings.map((card) => localizedLabelOf(card, artLanguageNow())))]);
    expect(new Set(names).size).toBe(names.length);
    expect(bringsLineOf([...brings, ...brings])).toBe(line);
  });
});
