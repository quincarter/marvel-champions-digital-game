import { describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { DeckView, PlayerStats } from "../../view/player-stats-model.js";

vi.mock("../../content/pool.js", () => ({ POOL_VERSION: "p1" }));

const { assignModelOf, deckActionsOf, playedDeckOf } = await import("./deck-actions.js");

const deck = (id: string, identityCardId = "spidey", aspects = ["justice"]): Deck =>
  ({ id, name: id, identityCardId, aspects, cards: [], source: { kind: "userBuilt" } }) as unknown as Deck;
const saved = [deck("tempo"), deck("brawl", "spidey", ["aggression"]), deck("cap-deck", "cap")];
const decks = Object.assign(new Map(saved.map((d) => [`custom:${d.id}`, d])), { saved });

const row = (over: Partial<DeckView> = {}): DeckView =>
  ({
    id: "loose:spidey:justice",
    name: "Spider-Man · Justice",
    identityCardId: "spidey",
    aspects: ["justice"],
    allGames: 5,
    assigned: [],
    played: { at: Date.UTC(2027, 0, 1, 12), identityCardId: "spidey", aspects: ["justice"], cards: ["a", "a", "b"] },
    ...over,
  }) as unknown as DeckView;

const options = { lang: "en" as const, showcase: true, isCard: () => true };
const stops = (view: DeckView, more = options) => deckActionsOf(view, decks, more).map((a) => a.stop);

describe("a deck row's buttons (#1827)", () => {
  test("a loose row, and a deleted deck's, offer a Showcase of the recorded list and the move", () => {
    expect(stops(row())).toEqual(["showcase:loose:spidey:justice", "assign:loose:spidey:justice"]);
    expect(stops(row({ id: "custom:deleted" }))).toEqual(["showcase:custom:deleted", "assign:custom:deleted"]);
    expect(deckActionsOf(row(), decks, options)[0]!.label).toBe("Showcase (as played on Jan 1, 2027)");
  });

  test("no list, no Showcase; no saved deck of the hero, no move; a saved deck's row offers neither move", () => {
    expect(stops(row({ played: null }))).toEqual(["assign:loose:spidey:justice"]);
    expect(stops(row(), { ...options, isCard: () => false })).toEqual(["assign:loose:spidey:justice"]);
    expect(stops(row({ identityCardId: "thor", played: null }))).toEqual([]);
    expect(stops(row({ id: "custom:tempo" }))).toEqual(["showcase:custom:tempo"]);
  });

  test("the row games were moved to offers to undo each move", () => {
    const view = row({ id: "custom:tempo", assigned: [{ from: "loose:spidey:justice", name: "Old", games: 5 }] });
    const undo = deckActionsOf(view, decks, options)[1]!;
    expect([undo.stop, undo.label, undo.detail]).toEqual([
      "unassign:loose:spidey:justice",
      "Undo: 5 games from Old",
      { type: "unassign", deckKey: "loose:spidey:justice" },
    ]);
  });

  test("the question counts the games already moved to the row's key, which come along", () => {
    const view = row({ id: "custom:deleted", allGames: 2 });
    const stats = {
      decks: [view],
      recordGames: { "custom:deleted": 2, "loose:spidey:justice": 3 },
    } as unknown as PlayerStats;
    const stored = { "loose:spidey:justice": { to: "custom:deleted", at: 1 } };
    const asked = assignModelOf({ from: view.id, to: "custom:tempo" }, stats, decks, "en", stored)!;
    expect(asked.intro).toContain("5 games");
    expect(asked.confirm!.text).toContain("Count 5 games");
  });

  test("and its undo counts the games that leave with it", () => {
    const view = row({
      id: "custom:tempo",
      assigned: [
        { from: "custom:deleted", name: "Gone", games: 2 },
        { from: "loose:spidey:justice", name: "Old", games: 3 },
      ],
    });
    const stored = {
      "custom:deleted": { to: "custom:tempo", at: 2 },
      "loose:spidey:justice": { to: "custom:deleted", at: 1 },
    };
    const labels = deckActionsOf(view, decks, { ...options, stored }).map((a) => a.label);
    expect(labels).toContain("Undo: 5 games from Gone");
    expect(labels).toContain("Undo: 3 games from Old");
  });

  test("before the saved decks are read, no row is taken for one that lost its deck", () => {
    const unread = new Map<string, Deck>();
    expect(deckActionsOf(row({ id: "custom:tempo" }), unread, options)).toEqual([]);
    expect(deckActionsOf(row(), unread, options)).toEqual([]);
  });

  test("the recorded list becomes a deck, copies counted", () => {
    const played = playedDeckOf(row({ id: "custom:deleted" }), () => true)!;
    expect(played.id).toBe("deleted");
    expect(played.cards).toEqual([
      { cardId: "a", quantity: 2 },
      { cardId: "b", quantity: 1 },
    ]);
  });

  test("the question lists the hero's saved decks, then counts the games and shows differing aspects", () => {
    const stats = { decks: [row()], recordGames: { [row().id]: 5 } } as unknown as PlayerStats;
    const picking = assignModelOf({ from: row().id, to: null }, stats, decks, "en")!;
    expect(picking.choices.map((c) => c.deckKey)).toEqual(["custom:brawl", "custom:tempo"]);
    const asked = assignModelOf({ from: row().id, to: "custom:brawl" }, stats, decks, "en")!;
    expect(asked.confirm!.text).toBe(
      "Count 5 games in brawl's record? Later games like these count there too. You can undo this.",
    );
    expect(asked.confirm!.note).toBe("The games were played with Justice; this deck is Aggression.");
    expect(assignModelOf({ from: row().id, to: "custom:tempo" }, stats, decks, "en")!.confirm!.note).toBeNull();
    // The picked deck was deleted under the question.
    expect(assignModelOf({ from: row().id, to: "custom:gone" }, stats, decks, "en")).toBeNull();
  });
});
