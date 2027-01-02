import { expect, test } from "vitest";
import type { Deck, DeckId } from "@mc/content";
import { ancestorNameOf, carriedNameOf } from "./ancestor-name.js";
import { lineageOfCopy } from "./deck-lineage.js";
import { preconDecks } from "./deck-list-model.js";
import { deckDisplayName } from "./deck-names.js";

const precon = preconDecks().find((deck) => (deck.identityCardId as string) === "01001a")!;
const own = (id: string, name: string, more: Partial<Deck> = {}): Deck =>
  ({ ...precon, id: id as DeckId, name, source: { kind: "userBuilt", createdAt: "" }, ...more }) as Deck;
const nearest = (parent: Deck) => lineageOfCopy(parent, 1).from[0]!;

test("a precon a deck was copied from goes by its name in the screen's language, its pack there or not", () => {
  const spanish = deckDisplayName(precon, "es");
  expect(spanish).not.toBe(precon.name);
  expect(ancestorNameOf(nearest(precon), undefined, "es")).toBe(spanish);
});

test("a saved deck goes by the name it has now, and one with no name by its hero and aspects", () => {
  expect(ancestorNameOf(nearest(own("a", "Old")), own("a", "New"))).toBe("New");
  expect(ancestorNameOf(nearest(own("a", "Old")), undefined)).toBe("Old");
  expect(ancestorNameOf(nearest(own("a", " ")), undefined, "en")).toBe("Spider-Man (Peter Parker) · Justice");
});

test("games carried from several decks are not put down to one of them", () => {
  const second = own("b", "Second", { lineage: lineageOfCopy(own("a", "First"), 1) });
  expect(carriedNameOf(lineageOfCopy(own("a", "First"), 2), () => undefined, "en")).toBe("First");
  expect(carriedNameOf(lineageOfCopy(second, 2), () => undefined, "en")).toBe("earlier decks");
  expect(carriedNameOf(lineageOfCopy(second, 2), () => undefined, "es")).toBe("mazos anteriores");
});
