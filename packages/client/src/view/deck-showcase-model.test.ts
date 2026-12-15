import { describe, expect, test } from "vitest";
import type { Deck } from "@mc/content";
import { currentCardsById, currentPool } from "../content/pool.js";
import { preconDecks } from "./deck-list-model.js";
import { deckStatsOf } from "./deck-stats.js";
import {
  SHOWCASE_COLUMNS,
  SHOWCASE_WIDTH,
  deckShowcaseSpec,
  showcaseFileName,
  showcaseLayout,
  showcaseUrls,
  type ShowcaseSpec,
} from "./deck-showcase-model.js";

const spider = preconDecks().find((deck) => deck.identityCardId === "01001a")!;

const specOf = (deck: Deck, urlOf: (url: string) => string | null = (url) => url): ShowcaseSpec =>
  deckShowcaseSpec({
    deck,
    pool: currentPool(),
    cardsById: currentCardsById(),
    heroName: "Spider-Man",
    language: "en",
    urlOf: (source) => (source ? urlOf(source.url) : null),
  });

describe("the Showcase picture's contents", () => {
  test("the header carries the deck's name, the hero, its aspect stamp and the counted cards", () => {
    const spec = specOf(spider);
    expect(spec.title).toBe(spider.name);
    expect(spec.hero).toBe("Spider-Man");
    expect(spec.stamps.map((stamp) => stamp.label)).toEqual(spider.aspects.map((aspect) => aspect.toUpperCase()));
    expect(spec.count).toBe(`${deckStatsOf(spider, currentPool()).countedCards} cards`);
    expect(spec.heroArt).not.toBeNull();
  });

  test("every card of the deck is shown once, grouped by type, with its copies", () => {
    const spec = specOf(spider);
    const shown = spec.groups.flatMap((group) => group.cards);
    const listed = spider.cards.filter((entry) => currentCardsById().has(entry.cardId as string));
    expect(shown.length).toBe(listed.length);
    expect(shown.reduce((sum, card) => sum + card.quantity, 0)).toBe(
      listed.reduce((sum, entry) => sum + entry.quantity, 0),
    );
    // Grouped by type ("ALLIES · 3"), never by aspect.
    expect(spec.groups.map((group) => group.label.split(" · ")[0])).toContain("ALLIES");
    for (const group of spec.groups) {
      const count = Number(group.label.split(" · ")[1]);
      expect(count).toBe(group.cards.reduce((sum, card) => sum + card.quantity, 0));
    }
  });

  test("a card with no scan has no URL, and its plate is drawn instead", () => {
    const spec = specOf(spider, () => null);
    expect(spec.heroArt).toBeNull();
    expect(spec.groups.every((group) => group.cards.every((card) => card.url === null))).toBe(true);
    expect(showcaseUrls(spec)).toEqual([]);
  });
});

describe("the Showcase picture's layout", () => {
  test("ten cards a row, the grid inside the picture, groups one under another", () => {
    expect(SHOWCASE_COLUMNS).toBe(10);
    const spec = specOf(spider);
    const layout = showcaseLayout(spec);
    expect(layout.width).toBe(SHOWCASE_WIDTH);
    let bottom = layout.headerRule.y;
    layout.groups.forEach((group, g) => {
      expect(group.cells).toHaveLength(spec.groups[g]!.cards.length);
      expect(group.labelAt.y).toBeGreaterThan(bottom);
      for (const cell of group.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(0);
        expect(cell.x + cell.width).toBeLessThanOrEqual(layout.width);
        expect(cell.y).toBeGreaterThan(group.labelAt.y);
        bottom = Math.max(bottom, cell.y + cell.height);
      }
    });
    expect(layout.height).toBeGreaterThan(bottom);
  });

  test("an eleventh card starts a second row under the first", () => {
    const cards = Array.from({ length: 11 }, (_, i) => ({ name: `c${i}`, quantity: 1, url: null }));
    const layout = showcaseLayout({ groups: [{ label: "ALLIES · 11", cards }] });
    const cells = layout.groups[0]!.cells;
    expect(cells[10]!.x).toBe(cells[0]!.x);
    expect(cells[10]!.y).toBeGreaterThan(cells[9]!.y + cells[9]!.height);
  });
});

test("the file name is the deck's name in plain letters", () => {
  expect(showcaseFileName("Spider-Man: Justicia ¡Ya!")).toBe("spider-man-justicia-ya-showcase.png");
  expect(showcaseFileName("***")).toBe("deck-showcase.png");
});
