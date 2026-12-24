/**
 * Issue #1679: the cards a card's printed text names, read from the card data. Each negative here is a false chip the
 * whole pool produced before its rule.
 */
import { describe, expect, test } from "vitest";
import type { AnyCard } from "@mc/content";
import { currentCardsById } from "../content/pool.js";
import type { CardFace } from "../art/art-source.js";
import { namedCardsOf, visibleTextsOf } from "./named-cards.js";

const cards = currentCardsById();
const lookup = (id: string): AnyCard | undefined => cards.get(id);
const named = (id: string, face: CardFace = { kind: "front" }, allSides = true): readonly string[] => {
  const card = cards.get(id)!;
  return namedCardsOf(card, cards, visibleTextsOf(card, face, allSides, lookup)).map((found) => found.name);
};
/** What `card` would name if it printed `text`. */
const namedIn = (id: string, text: string): readonly string[] =>
  namedCardsOf(cards.get(id)!, cards, [text]).map((found) => found.card.id);

describe("the cards a card names", () => {
  test("Establish Safehouse leads to its other side and to Safehouse, and the other side leads to Safehouse", () => {
    expect(named("40191a")).toEqual(["Safehouse Established", "Safehouse"]);
    expect(named("40191b")).toEqual(["Safehouse"]);
  });

  test("the longest name wins, so a longer card's name never names the shorter one inside it", () => {
    expect(namedIn("40191a", "Flip this card and put Safehouse Established into play.")).toEqual(["40191b"]);
  });

  test("a card never names itself", () => {
    expect(named("40197")).toEqual([]);
    expect(namedIn("40197", "Exhaust Safehouse.")).toEqual([]);
  });

  test("a name that is also a trait is a card only as 'the X <type>'", () => {
    // Genius is a resource card and a trait; the Daily Bugle is an environment and a trait of supports.
    expect(namedIn("29028", "Play only if your identity has the Genius trait.")).toEqual([]);
    expect(namedIn("60151a", "Remove 1 stamina counter from a Daily Bugle support you control.")).toEqual([]);
  });

  test("a keyword, an ability's title, a character's possessive and part of a phrase name no card", () => {
    expect(namedIn("40191a", "Surge. (After this card is revealed, reveal another.)")).toEqual([]);
    expect(namedIn("18001a", "Finesse — Response: After you play an event, draw 1 card.")).toEqual([]);
    expect(namedIn("21098a", "Place 1 threat on Corvus Glaive's scheme.")).toEqual([]);
    expect(namedIn("21002", "Energy form. Permanent.")).toEqual([]);
    expect(named("03001a")).not.toContain("Captain America");
  });

  test("prefers the printing in the card's own set", () => {
    const dense = namedCardsOf(cards.get("26001a")!, cards, ["While you are in Intangible mass form."]);
    expect(dense.map((found) => found.card.id)).toEqual(["26002"]);
  });

  test("a name printed on a card's back side gives that side", () => {
    const back = namedCardsOf(cards.get("26001a")!, cards, ["While you are in Dense mass form."]);
    expect(back).toMatchObject([{ name: "Dense", back: true, card: { id: "26002" } }]);
    const both = namedCardsOf(cards.get("26001a")!, cards, ["In Dense mass form, or in Intangible mass form."]);
    expect(both.map((found) => [found.name, found.back])).toEqual([
      ["Dense", true],
      ["Intangible", false],
    ]);
  });

  test("a card named twice gets one chip", () => {
    const names = named("21098a", { kind: "mainSchemeStage", stageIndex: 0, side: "B" });
    expect(new Set(names).size).toBe(names.length);
  });

  test("the trait is not the card that shares its name, and an encounter set is not one either", () => {
    expect(namedIn("57069", "When Revealed: If you have the Hunted trait, this card gains surge.")).toEqual([]);
    // Weapon Master is a treachery and, in this list, the name of its modular set.
    expect(named("04096a", { kind: "mainSchemeStage", stageIndex: 0, side: "A" })).not.toContain("Weapon Master");
  });

  test("another side is read only where the sheet offers it, and a facedown card reads nothing", () => {
    const flip = {
      ...cards.get("40197")!,
      text: { printed: "", current: "" },
      flipSide: { name: "Back", text: { printed: "", current: "Find the Safehouse Established environment." } },
    } as unknown as AnyCard;
    expect(visibleTextsOf(flip, { kind: "front" }, false, lookup)).toEqual([""]);
    expect(visibleTextsOf(flip, { kind: "front" }, true, lookup)).toHaveLength(2);
    expect(visibleTextsOf(cards.get("40191a")!, { kind: "front" }, false, lookup)).toHaveLength(1);
    expect(visibleTextsOf(cards.get("40191a")!, { kind: "back" } as CardFace, true, lookup)).toEqual([]);
  });

  test("a main scheme's other stages are never read", () => {
    const card = cards.get("01137a")!;
    if (card.type !== "main_scheme") throw new Error("not a main scheme");
    expect(card.stages.length).toBeGreaterThan(1);
    const stage = card.stages[0]!;
    const face = { kind: "mainSchemeStage", stageIndex: 0, side: "B" } as const;
    expect(visibleTextsOf(card, face, false, lookup)).toEqual([stage.text.current]);
    expect(visibleTextsOf(card, face, true, lookup)).toEqual([stage.aSide.text.current, stage.text.current]);
  });
});
