import { describe, expect, test, vi } from "vitest";
import type { DeckInsights } from "../view/deck-insights.js";
import type { StatsNames } from "../view/player-stats-model.js";
import { loadSpanishSearch, resetSpanishSearchForTest } from "../view/spanish-search.js";
import { cardAboutOf, cardPlaySectionOf, deckInsightsNow } from "./card-play.js";

const moved = vi.hoisted(() => ({ to: {} as Record<string, string> }));
vi.mock("../view/assigned-decks-now.js", () => ({ assignedDecksNow: () => Promise.resolve(moved.to) }));

const NAMES: StatsNames = {
  cardName: (id) => ({ spidey: "Spider-Man (Peter Parker)", webs: "Web-Shooter" })[id],
  cardType: (id) => ({ spidey: "hero_identity", webs: "upgrade", minion: "minion" })[id],
  cardAspect: () => undefined,
  scenarioName: () => undefined,
  starterDeck: () => undefined,
};

const usage = {
  games: 2,
  wins: 1,
  losses: 1,
  lostToScheme: 1,
  lostToWipe: 0,
  tracked: 2,
  inDeck: { webs: 2 },
  usedIn: { webs: 1 },
  wonWith: { webs: 1 },
  damage: 0,
  thwart: 0,
  plays: { webs: 2 },
  activations: {},
};
const INSIGHTS: DeckInsights = { heroes: { spidey: usage }, decks: {}, villains: {} };

describe("cardPlaySectionOf", () => {
  test("a player card: titled with the hero in a game, plainly outside one", () => {
    expect(cardPlaySectionOf(INSIGHTS, "webs", "spidey", NAMES)?.title).toBe("Your play with Spider-Man");
    expect(cardPlaySectionOf(INSIGHTS, "webs", null, NAMES)?.title).toBe("Your play");
    expect(cardPlaySectionOf(INSIGHTS, "webs", null, NAMES)?.lines[0]).toEqual({
      label: "In your deck",
      value: "2 games",
    });
  });

  test("nothing for an encounter card, an identity, or a card never in a deck", () => {
    expect(cardPlaySectionOf(INSIGHTS, "minion", null, NAMES)).toBeNull();
    expect(cardPlaySectionOf(INSIGHTS, "spidey", null, NAMES)).toBeNull();
    expect(cardPlaySectionOf({ heroes: {}, decks: {}, villains: {} }, "webs", null, NAMES)).toBeNull();
  });
});

describe("deckInsightsNow", () => {
  // A stand-in fold: the real one loads the whole pool, which is slow under a full parallel run.
  const fold = async (): Promise<DeckInsights> => ({ heroes: {}, decks: {}, villains: {} });
  test("reuses the fold for 30 s, then reads the saves again", async () => {
    let reads = 0;
    const listSaves = async () => {
      reads++;
      return [];
    };
    await deckInsightsNow(listSaves, 1_000, fold);
    await deckInsightsNow(listSaves, 20_000, fold);
    expect(reads).toBe(1);
    await deckInsightsNow(listSaves, 40_000, fold);
    expect(reads).toBe(2);
  });

  test("folds again once the deck old games count in changes, though the stored choice did not", async () => {
    let reads = 0;
    const listSaves = async () => {
      reads++;
      return [];
    };
    moved.to = { "loose:a:": "starter:pack-precon" };
    await deckInsightsNow(listSaves, 100_000, fold);
    await deckInsightsNow(listSaves, 100_001, fold);
    expect(reads).toBe(1);
    // The pack is removed (or the deck deleted): the same choice now resolves to nothing.
    moved.to = {};
    await deckInsightsNow(listSaves, 100_002, fold);
    expect(reads).toBe(2);
  });

  test("a failed read is not kept: the next ask reads again", async () => {
    let reads = 0;
    const failing = async (): Promise<never> => {
      reads++;
      throw new Error("no storage");
    };
    await expect(deckInsightsNow(failing, 1_000_000, fold)).rejects.toThrow("no storage");
    await expect(deckInsightsNow(failing, 1_000_001, fold)).rejects.toThrow("no storage");
    expect(reads).toBe(2);
  });
});

describe("cardAboutOf (#1135)", () => {
  const card = {
    id: "webs",
    name: "Web-Shooter",
    type: "upgrade",
    aspect: "justice",
    traits: ["Tech"],
    keywords: [],
  } as never as import("@mc/content").AnyCard;
  const names = {
    ...NAMES,
    cardName: (id: string) => ({ tac: "Tackle", bot: "Interrogation Room" })[id],
    cardType: () => "event",
    cardAspect: () => "aggression",
  };
  const together = { webs: { tac: 3, bot: 2, once: 1 } };

  test("search tags, the cards it is often played with, and its copies in the deck", () => {
    const about = cardAboutOf({
      card,
      packName: "Core Set",
      insights: { heroes: {}, decks: {}, villains: {}, together },
      deckCopies: 2,
      names,
    })!;
    expect(about.title).toBe("About this card");
    const value = (label: string) => about.lines.find((line) => line.label === label)?.value;
    expect(value("Search tags")).toBe("Tech, upgrade, justice, Core Set");
    expect(value("Often played with")).toBe("Tackle, Interrogation Room");
    expect(value("In this deck")).toBe("×2");
  });

  test("with Spanish cards the tags are the Spanish words, once their tables are in", async () => {
    const tags = () =>
      cardAboutOf({ card, packName: "Core Set", lang: "es", insights: null, deckCopies: null, names })!.lines[0]!.value;
    resetSpanishSearchForTest();
    expect(tags()).toBe("Tech, upgrade, justice, Core Set");
    expect(await loadSpanishSearch("es")).toBe(true);
    expect(tags()).toMatch(/Mejora.*Justicia.*Caja básica/i);
    expect(tags()).not.toMatch(/upgrade|justice|Core Set/);
    // A trait the Spanish cards leave in English is still a word the search finds.
    const shuri = { ...card, traits: ["Wakanda"] } as never as typeof card;
    expect(cardAboutOf({ card: shuri, lang: "es", insights: null, deckCopies: null, names })!.lines[0]!.value).toMatch(
      /wakanda/i,
    );
    // One word each, though a search finds "Patrulla-X" and "Básica" too.
    const basic = { ...card, traits: ["X-Men"], aspect: "basic" } as never as typeof card;
    const shown = cardAboutOf({ card: basic, lang: "es", insights: null, deckCopies: null, names })!.lines[0]!.value;
    expect(shown.split(", ")).toHaveLength(3);
  });

  test("a card outside the deck says so, and none is shown outside the deck builder", () => {
    const out = cardAboutOf({ card, insights: null, deckCopies: 0, names })!;
    expect(out.lines.find((line) => line.label === "In this deck")?.value).toBe("Not in the deck");
    const plain = cardAboutOf({ card, insights: null, deckCopies: null, names })!;
    expect(plain.lines.map((line) => line.label)).toEqual(["Search tags"]);
  });

  test("names the cards as shown in the card language when given", () => {
    const about = cardAboutOf({
      card,
      insights: { heroes: {}, decks: {}, villains: {}, together },
      deckCopies: null,
      names,
      labelOf: (id) => (id === "tac" ? "Placaje" : undefined),
    })!;
    expect(about.lines.find((line) => line.label === "Often played with")?.value).toBe("Placaje, Interrogation Room");
  });
});
