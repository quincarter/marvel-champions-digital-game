import { describe, expect, test } from "vitest";
import type { Deck } from "@mc/content";
import { currentCardsById, currentPool } from "../content/pool.js";
import { preconDecks } from "./deck-list-model.js";
import { deckStatsOf } from "./deck-stats.js";
import {
  SHOWCASE_CARD,
  SHOWCASE_MAX_AREA,
  deckShowcaseSpec,
  mostUsedCards,
  packShowcase,
  showcaseColumns,
  showcaseFileName,
  showcaseLayout,
  showcaseMarks,
  showcaseUrls,
  type ShowcaseCard,
  type ShowcaseSpec,
  type ShowcaseUsage,
} from "./deck-showcase-model.js";

const precon = (identityCardId: string): Deck => preconDecks().find((deck) => deck.identityCardId === identityCardId)!;
const spider = precon("01001a");
const spectrum = precon("21001a");
const storm = precon("36001a");
const withSideScheme = preconDecks().find((deck) =>
  deck.cards.some((entry) => currentCardsById().get(entry.cardId as string)?.type === "player_side_scheme"),
)!;

const specOf = (
  deck: Deck,
  urlOf: (url: string) => string | null = (url) => url,
  usage: ShowcaseUsage | null = null,
): ShowcaseSpec =>
  deckShowcaseSpec({
    deck,
    pool: currentPool(),
    cardsById: currentCardsById(),
    heroName: "Spider-Man",
    language: "en",
    urlOf: (source) => (source ? urlOf(source.url) : null),
    corners: "rounded",
    usage,
  });

const cards = (count: number, wide: (i: number) => boolean = () => false): ShowcaseCard[] =>
  Array.from({ length: count }, (_, i) => ({
    name: `c${i}`,
    quantity: 1,
    url: null,
    ...(wide(i) ? { wide: true } : {}),
  }));

describe("the Showcase picture's contents", () => {
  test("the header carries the deck's name, the hero, its aspect stamp and the counted cards", () => {
    const spec = specOf(spider);
    expect(spec.title).toBe(spider.name);
    expect(spec.hero).toBe("Spider-Man");
    expect(spec.stamps.map((stamp) => stamp.label)).toEqual(spider.aspects.map((aspect) => aspect.toUpperCase()));
    expect(spec.count).toBe(`${deckStatsOf(spider, currentPool()).countedCards} cards`);
    expect(spec.record).toBeNull();
    expect(spec.corners).toBe("rounded");
  });

  test("a version of a deck says the day it was last played, or that it never was (#1827)", () => {
    const of = (playedOn: string | null): string =>
      deckShowcaseSpec({
        ...{ deck: spider, pool: currentPool(), cardsById: currentCardsById(), heroName: "Spider-Man" },
        ...{ language: "en", urlOf: () => null, corners: "rounded", playedOn },
      }).hero;
    expect(of("Jan 1, 2027")).toBe("Spider-Man · as played on Jan 1, 2027");
    expect(of(null)).toBe("Spider-Man · never played");
  });

  test("the hero is the first card, alone in its group", () => {
    const spec = specOf(spider);
    expect(spec.groups[0]!.label).toBe("HERO");
    expect(spec.groups[0]!.cards).toHaveLength(1);
    expect(spec.groups[0]!.cards[0]!.url).not.toBeNull();
  });

  test("every card of the deck is shown once, grouped by type, with its copies", () => {
    const spec = specOf(spider);
    const shown = spec.groups.slice(1).flatMap((group) => group.cards);
    const listed = spider.cards.filter((entry) => currentCardsById().has(entry.cardId as string));
    expect(shown.length).toBe(listed.length);
    expect(shown.reduce((sum, card) => sum + card.quantity, 0)).toBe(
      listed.reduce((sum, entry) => sum + entry.quantity, 0),
    );
    expect(spec.groups.map((group) => group.label.split(" · ")[0])).toContain("ALLIES");
    for (const group of spec.groups.slice(1)) {
      expect(Number(group.label.split(" · ")[1])).toBe(group.cards.reduce((sum, card) => sum + card.quantity, 0));
    }
  });

  test("the cards that start in play (Spectrum's energy forms) get their own group, beside the hero", () => {
    const spec = specOf(spectrum);
    const setup = spec.groups[1]!;
    expect(setup.label.startsWith("SETUP")).toBe(true);
    expect(setup.cards.map((card) => card.name)).toEqual(expect.arrayContaining(["Gamma", "Photon", "Pulsar"]));
  });

  test("the identity's separate decks (Storm's Weather) are shown last, outside the card count", () => {
    const spec = specOf(storm);
    const weather = spec.groups.at(-1)!;
    expect(weather.label).toBe("WEATHER DECK · 4");
    expect(weather.cards).toHaveLength(4);
    // The count is the deck's own: the Weather deck's four supports are not in it.
    expect(spec.count).toBe(`${deckStatsOf(storm, currentPool()).countedCards} cards`);
    const shownInDeck = spec.groups
      .slice(1, -1)
      .reduce((sum, group) => sum + group.cards.reduce((n, card) => n + card.quantity, 0), 0);
    expect(shownInDeck).toBe(storm.cards.reduce((sum, entry) => sum + entry.quantity, 0));
    // Nor the obligation and the nemesis set, which Deck check lists beside them.
    expect(spec.groups.some((group) => /OBLIGATION|NEMESIS/.test(group.label))).toBe(false);
  });

  test("a player side scheme is marked wide; nothing else is", () => {
    const spec = specOf(withSideScheme);
    const wide = spec.groups.flatMap((group) => group.cards).filter((card) => card.wide);
    const schemes = new Set(
      withSideScheme.cards
        .map((entry) => entry.cardId as string)
        .filter((id) => currentCardsById().get(id)?.type === "player_side_scheme"),
    );
    expect(wide.length).toBe(schemes.size);
    expect(wide.length).toBeGreaterThan(0);
  });

  test("a card with no scan has no URL, and its plate is drawn instead", () => {
    const spec = specOf(spider, () => null);
    expect(spec.groups.every((group) => group.cards.every((card) => card.url === null))).toBe(true);
    expect(showcaseUrls(spec)).toEqual([]);
  });
});

describe("Show usage", () => {
  const byId = currentCardsById();
  const ids = [...new Set(spider.cards.map((entry) => entry.cardId as string))];
  const resource = ids.find((id) => byId.get(id)?.type === "resource")!;
  const others = ids.filter((id) => byId.get(id)?.type !== "resource");

  test("the five most used cards count plays and abilities used together, resources left out", () => {
    const usage = {
      plays: { [resource]: 50, [others[0]!]: 3, [others[1]!]: 1, [others[2]!]: 4, [others[3]!]: 2 },
      activations: { [others[1]!]: 6, [others[4]!]: 2, [others[5]!]: 2 },
    };
    const top = mostUsedCards(spider, byId, usage);
    expect(top.has(resource)).toBe(false);
    // 7, 4, 3, then the two cards on 2 that come first in the deck (the third card on 2 is left out).
    expect([...top.keys()]).toEqual([others[1], others[2], others[0], others[3], others[4]]);
    expect(top.get(others[1]!)).toBe(7);
  });

  test("the picture marks those cards and shows the deck's games and wins under the title", () => {
    const usage: ShowcaseUsage = { games: 3, wins: 1, plays: { [others[0]!]: 1 }, activations: {} };
    const spec = specOf(spider, undefined, usage);
    expect(spec.record).toBe("3 games · 1 win");
    const marked = spec.groups.flatMap((group) => group.cards).filter((card) => card.uses);
    expect(marked.map((card) => card.uses)).toEqual(["★ 1 use"]);
    expect(showcaseMarks(spec)).toBe(1);
    expect(showcaseMarks(specOf(spider))).toBe(0);
    expect(
      specOf(spider)
        .groups.flatMap((group) => group.cards)
        .some((card) => card.uses),
    ).toBe(false);
  });
});

describe("the Showcase grid", () => {
  test("a side scheme never splits across rows: the cell it can't start in stays empty", () => {
    const packed = packShowcase([1, 1, 1, 1, 1, 2], 6);
    expect(packed.at[5]).toEqual({ row: 1, column: 0 });
    // The first row's last cell, and the four after the side scheme.
    expect(packed.empty).toBe(5);
    expect(packed.rows).toBe(2);
  });

  test("the columns, from 6 to 10, are the count that leaves the fewest empty cells", () => {
    // 28 cards: four rows of seven, and no other count fills its rows.
    expect(showcaseColumns(Array<number>(28).fill(1))).toBe(7);
    // 30 fill rows of both 6 and 10, and 10 is the shorter picture.
    expect(showcaseColumns(Array<number>(30).fill(1))).toBe(10);
    // Nine cards and a side scheme: six columns leave one cell empty, every other count more.
    expect(showcaseColumns([...Array<number>(9).fill(1), 2])).toBe(6);
    // A tiny deck still gets six columns.
    expect(showcaseColumns([1, 1, 1])).toBe(6);
  });

  test("one grid: cards at a readable size, each label over its group's first card, groups sharing rows", () => {
    const spec = specOf(spider);
    const layout = showcaseLayout(spec);
    expect(layout.columns).toBeGreaterThanOrEqual(6);
    expect(layout.columns).toBeLessThanOrEqual(10);
    const hero = layout.groups[0]!.cells[0]!;
    expect(hero.width).toBe(SHOWCASE_CARD.width);
    expect(hero.height).toBe(SHOWCASE_CARD.height);
    // The next group starts on the hero's row, right after it: no new row per type.
    const next = layout.groups[1]!.cells[0]!;
    expect(next.y).toBe(hero.y);
    expect(next.x).toBeGreaterThan(hero.x + hero.width);
    const right = Math.max(...layout.groups.flatMap((group) => group.cells.map((cell) => cell.x + cell.width)));
    for (const group of layout.groups) {
      const first = group.cells[0]!;
      expect(group.labelAt.x).toBe(first.x);
      expect(group.labelAt.y).toBeLessThan(first.y);
      expect(group.labelAt.y).toBeGreaterThan(layout.headerRule.y);
      expect(group.labelAt.x + group.labelAt.maxWidth).toBeLessThanOrEqual(right);
      for (const cell of group.cells) expect(cell.y + cell.height).toBeLessThan(layout.height);
    }
    // Two labels on one row never overlap: the first is cut where the second begins.
    expect(layout.groups[0]!.labelAt.x + layout.groups[0]!.labelAt.maxWidth).toBeLessThan(next.x);
  });

  test("a side scheme takes two cells side by side, at a card's height", () => {
    const layout = showcaseLayout({ groups: [{ label: "A", cards: cards(4, (i) => i === 2) }] });
    const [a, b, scheme, d] = layout.groups[0]!.cells;
    const gap = b!.x - a!.x - a!.width;
    expect(scheme!.y).toBe(a!.y);
    expect(scheme!.height).toBe(SHOWCASE_CARD.height);
    expect(scheme!.width).toBe(2 * SHOWCASE_CARD.width + gap);
    expect(d!.x).toBe(scheme!.x + scheme!.width + gap);
  });

  test("a picture too big for a phone's canvas is drawn smaller, never refused", () => {
    const big = showcaseLayout({ groups: [{ label: "A", cards: cards(120) }] });
    expect(big.scale).toBeLessThan(1);
    expect(big.pixelWidth * big.pixelHeight).toBeLessThanOrEqual(SHOWCASE_MAX_AREA);
    const small = showcaseLayout({ groups: [{ label: "A", cards: cards(12) }] });
    expect(small.scale).toBe(1);
    expect(small.pixelWidth).toBe(small.width);
  });
});

test("the file name is the deck's name in plain letters: a JPEG to save, a PNG when asked", () => {
  expect(showcaseFileName("Spider-Man: Justicia ¡Ya!")).toBe("spider-man-justicia-ya-showcase.jpg");
  expect(showcaseFileName("***", "png")).toBe("deck-showcase.png");
});
