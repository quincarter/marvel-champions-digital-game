/**
 * Issue #1679: the cards a card's printed text names, read from the card data. Each negative here is a false chip the
 * whole pool produced before its rule.
 */
import { defaultFaceFor } from "../art/art-source.js";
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
const opens = (id: string): Readonly<Record<string, string>> => {
  const card = cards.get(id)!;
  const texts = visibleTextsOf(card, { kind: "front" }, true, lookup);
  return Object.fromEntries(namedCardsOf(card, cards, texts).map((found) => [found.name, found.card.id]));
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

  test("a prisoner's Holding Cell is the one on its own other side, whichever is in play", () => {
    for (const [prisoner, cell] of [
      ["50105b", "50105a"],
      ["50106b", "50106a"],
      ["50107b", "50107a"],
      ["50108b", "50108a"],
    ] as const) {
      const card = cards.get(prisoner)!;
      const texts = visibleTextsOf(card, { kind: "front" }, true, lookup);
      const cells = namedCardsOf(card, cards, texts, new Set(["50105a"])).filter(({ name }) => name === "Holding Cell");
      expect(cells.map((found) => found.card.id)).toEqual([cell]);
    }
  });

  test("a leader sharing a hero's name is named by its type (Civil War)", () => {
    expect(opens("56207")["Captain America"]).toBe("56137");
    expect(opens("56213")["Spider-Woman"]).toBe("56168");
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

  test("its own encounter set comes before the rest of its product", () => {
    // Each scenario's villain, not the same character's card in another set of the same box.
    expect(opens("60161a").Kingpin).toBe("60159a");
    expect(opens("60068a").Bullseye).toBe("60065");
    expect(opens("40166a").Stryfe).toBe("40163");
    expect(opens("45149").Apocalypse).toBe("45184a");
    expect(opens("21102")["Avengers Tower"]).toBe("21100a");
    expect(opens("16082a").Collector).toBe("16080a");
    expect(opens("56116")["Unregistered Super"]).toBe("56114");
    expect(opens("32125a").Toad).toBe("32124a");
    expect(opens("50163").Batroc).toBe("50161");
  });

  test("between printings as near as each other, the one on the table wins", () => {
    const card = cards.get("60161a")!;
    const found = namedCardsOf(card, cards, ["Kingpin attacks you."], new Set(["60160a"]));
    expect(found.map((named) => named.card.id)).toEqual(["60160a"]);
    // The card's own encounter set still comes first.
    const nemesis = namedCardsOf(card, cards, ["Kingpin attacks you."], new Set(["60061"]));
    expect(nemesis.map((named) => named.card.id)).toEqual(["60159a"]);
  });

  test("an unrelated printing on the table neither takes a chip over nor removes it", () => {
    // Each with a card of the same name from further away in play: Wrecker, Dagger, Wrapped in Metal, Loki.
    for (const [id, far] of [
      ["07001a", "24065"],
      ["60020", "56195"],
      ["49010", "32150"],
      ["21189a", "06028"],
    ] as const) {
      const card = cards.get(id)!;
      const face = defaultFaceFor(card);
      const texts = visibleTextsOf(card, face, true, (other) => cards.get(other));
      const ids = (inPlay: ReadonlySet<string>) => namedCardsOf(card, cards, texts, inPlay).map((n) => n.card.id);
      expect(ids(new Set([far]))).toEqual(ids(new Set()));
    }
  });

  test("a villain that shares a hero's name is named by its own set, or by its type", () => {
    expect(opens("32147").Magneto).toBe("32138");
    expect(opens("50068")["Black Widow"]).toBe("50064");
    expect(opens("65019")).toMatchObject({ Archpriestess: "65012a", Daredevil: "65013a", Gorgon: "65015a" });
    expect(namedIn("40197", "Search the encounter deck for the Venom minion.")).toEqual(["56087"]);
    expect(namedIn("40197", "Venom attacks you. Deal 1 damage to Iron Man.")).toEqual([]);
    expect(opens("56177")).not.toHaveProperty("Venom");
  });

  test("a villain's side is named by its own name", () => {
    expect(opens("60114")["Typhoid Mary"]).toBe("60110b");
    // Both of its names in one text give one chip.
    expect(named("02006a").filter((name) => name === "Norman Osborn" || name === "Green Goblin")).toHaveLength(1);
  });

  test("a list of encounter sets in brackets names no card", () => {
    expect(opens("21165a")).not.toHaveProperty("Enchantress");
  });

  test('a villain or main scheme asked for as "front" reads the face the sheet shows', () => {
    for (const id of ["01094", "01097a"]) {
      expect(visibleTextsOf(cards.get(id)!, { kind: "front" }, false, lookup)).not.toEqual([]);
    }
  });
});

/** Every face a sheet can reach, each stage of a villain and a main scheme included. */
function facesOf(card: AnyCard): readonly CardFace[] {
  if (card.type === "main_scheme")
    return card.stages.map((_, stageIndex) => ({ kind: "mainSchemeStage", stageIndex, side: "A" }));
  if (card.type === "villain")
    return card.sides.flatMap((side, sideIndex) =>
      side.stages.map((_, stageIndex): CardFace => ({ kind: "villainStage", sideIndex, stageIndex })),
    );
  return [{ kind: "front" }];
}

describe("the whole pool", () => {
  const reads = [...cards.values()]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((card) => {
      const texts = facesOf(card).flatMap((face) => visibleTextsOf(card, face, true, lookup));
      return { card, texts, found: namedCardsOf(card, cards, texts) };
    })
    .filter((read) => read.found.length > 0);
  const setsOf = (card: AnyCard): readonly string[] => ("encounterSetIds" in card ? card.encounterSetIds : []);
  const namesOf = (card: AnyCard): readonly string[] => [
    card.name,
    ...("flipSide" in card && card.flipSide ? [card.flipSide.name] : []),
    ...(card.type === "villain" ? card.sides.map((side) => side.name) : []),
  ];

  test("where the card's own encounter set has the name, the chip opens that card", () => {
    const wrong: string[] = [];
    for (const { card, texts, found } of reads) {
      const inSet = (other: AnyCard): boolean => setsOf(other).some((id) => setsOf(card).some((own) => own === id));
      for (const { name, card: opened } of found) {
        if (inSet(opened)) continue;
        const own = [...cards.values()].filter(
          (other) => other.id !== card.id && other.type !== "hero_identity" && inSet(other),
        );
        if (!own.some((other) => namesOf(other).includes(name))) continue;
        // The text may ask for another kind of card by its type ("the Avalanche minion", beside the villain).
        if (texts.some((text) => text.includes(`${name} ${opened.type.replace("_", " ")}`))) continue;
        wrong.push(`${card.id} ${name} -> ${opened.id}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  // A changed line here is a chip that changed: read it before updating the file (`vitest -u`).
  test("every card's chips are as reviewed", async () => {
    const lines = reads.map(({ card, found }) => {
      const chips = found.map((named) => `${named.name} = ${named.card.id}${named.back ? " (back)" : ""}`);
      return `${card.id} ${card.name}: ${chips.join(", ")}`;
    });
    await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./named-cards.pool.txt");
  });
});
