/** What a selected deck's row says of its record: a copy's games, whose they are, and nothing it does not know yet (#1827). */
import { expect, test, vi } from "vitest";
import type { Deck, DeckId } from "@mc/content";
import type { DecksState } from "./decks-state.js";

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} }, GameObjects: {} } }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: {} }) }));
vi.mock("../../dom/hero-picture.js", () => ({ heroPictureOf: () => ({ src: null, cover: { x: 0, y: 0 } }) }));

const { POOL_VERSION, currentDeps, currentPool } = await import("../../content/pool.js");
const { deckOptionOf, preconDecks } = await import("../../view/deck-list-model.js");
const { lineageOfCopy } = await import("../../view/deck-lineage.js");
const { deckRowModel } = await import("./decks-list-model.js");

const precon = preconDecks()[0]!;
const own = (id: string, name: string, lineage?: Deck["lineage"]): Deck => ({
  ...{ ...precon, id: id as DeckId, name, source: { kind: "userBuilt", createdAt: "" } },
  ...(lineage ? { lineage } : {}),
});
const parent = own("p", "Webs");
const copy = own("c", "Tempo", lineageOfCopy(parent, 5));

const none = { wins: 0, losses: 0, gamesPlayed: 0 };
const carried = { ...none, key: { kind: "custom", deckId: "c" }, carried: { wins: 2, losses: 1, gamesPlayed: 3 } };
function listingOf(deck: Deck, st: Partial<Record<"history" | "counting" | "savedDecks", unknown>>) {
  const state = { selectedDeckId: deck.id, deckPictures: new Map(), history: null, savedDecks: [parent, copy], ...st };
  const row = { kind: "deck", option: deckOptionOf(deck, currentPool(), POOL_VERSION, currentDeps()) };
  return deckRowModel({ st: state as unknown as DecksState, row: row as never, width: 400, rowHeight: 84 }).listing!;
}
const footOf = (...args: Parameters<typeof listingOf>): string | undefined => listingOf(...args).foot;

test("a copy's row says whose games it counts, and no one deck's when they are several's", () => {
  const history = { decks: [carried] };
  expect(listingOf(copy, { history })).toMatchObject({
    foot: "Not played yet · 2–1 record",
    footNote: "includes 3 games from Webs",
  });
  const third = own("c", "Third", lineageOfCopy(own("x", "Second", copy.lineage), 9));
  expect(listingOf(third, { history }).footNote).toBe("includes 3 games from earlier decks");
  const played = { ...carried, gamesPlayed: 1, carried: none };
  expect(listingOf(copy, { history: { decks: [played] } })).not.toHaveProperty("footNote");
});

test("says never played only once the games are counted", () => {
  expect(footOf(parent, { history: { decks: [] }, counting: false })).toBe("Never played.");
  expect(footOf(parent, { history: { decks: [] }, counting: true })).toBe("Counting your games…");
  // A record it has already stays up while it is counted again.
  expect(footOf(copy, { history: { decks: [carried] }, counting: true })).toContain("2–1 record");
  // The games could not be read.
  expect(footOf(parent, { history: null, counting: false })).toBeUndefined();
});
