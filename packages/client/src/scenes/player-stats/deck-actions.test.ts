import { describe, expect, test, vi } from "vitest";
import type { CardId, Deck } from "@mc/content";
import type { DeckView, PlayerStats } from "../../view/player-stats-model.js";

vi.mock("../../content/pool.js", () => ({ POOL_VERSION: "p1" }));

const { deckDisplayName } = await import("../../view/deck-names.js");
const { assignModelOf, deckActionsOf, playedDeckOf } = await import("./deck-actions.js");

const { lineageOfCopy } = await import("../../view/deck-lineage.js");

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
    lists: [],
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

  test("a removed pack's precon is loose too, and its Showcase files under its own id", () => {
    const gone = row({ id: "starter:mod-precon" });
    expect(stops(gone)).toEqual(["showcase:starter:mod-precon", "assign:starter:mod-precon"]);
    expect(playedDeckOf(gone, () => true)!.id).toBe("mod-precon");
    expect(stops(row({ id: "starter:mod-precon", played: null }))).toEqual(["assign:starter:mod-precon"]);
  });

  test("a starter row offers no move while the startup packs are still loading", () => {
    const loading = Object.assign(new Map(decks), { saved, packsPending: new Promise<void>(() => undefined) });
    expect(deckActionsOf(row({ id: "starter:mod-precon" }), loading, options).map((a) => a.stop)).toEqual([
      "showcase:starter:mod-precon",
    ]);
    expect(deckActionsOf(row(), loading, options).map((a) => a.stop)).toContain("assign:loose:spidey:justice");
  });

  test("a deck saved with no name is called by its hero and aspect", () => {
    const blank = { ...deck("blank"), name: "  " } as Deck;
    const withBlank = Object.assign(new Map([["custom:blank", blank]]), { saved: [blank] });
    const view = row({ heroName: "Spider-Man" });
    const stats = { decks: [view], recordGames: { [view.id]: 5 } } as unknown as PlayerStats;
    const picking = assignModelOf({ from: view.id, to: null }, stats, withBlank, "en", {})!;
    expect(picking.choices[0]!.label).toBe("Spider-Man · Justice");
    const asked = assignModelOf({ from: view.id, to: "custom:blank" }, stats, withBlank, "en", {})!;
    expect(asked.confirm!.text).toContain("in Spider-Man · Justice's record");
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

  test("a precon of the hero comes after the saved decks, as somewhere to put the games", () => {
    const precon = {
      ...deck("Spider-Man (Justice)"),
      source: { kind: "precon", starterDeckId: "spidey-justice" },
    } as unknown as Deck;
    const withPrecon = Object.assign(new Map([...decks, ["starter:spidey-justice", precon]]), { saved });
    const stats = { decks: [row()], recordGames: { [row().id]: 5 } } as unknown as PlayerStats;
    const picking = assignModelOf({ from: row().id, to: null }, stats, withPrecon, "en", {})!;
    expect(picking.choices.map((c) => [c.deckKey, c.label])).toEqual([
      ["custom:brawl", "brawl · Aggression"],
      ["custom:tempo", "tempo · Justice"],
      ["starter:spidey-justice", "Spider-Man (Justice) (precon) · Justice"],
    ]);
    // A name that already says so is not told twice; like every deck list, its aspect is said once, after it.
    const named = { ...precon, name: "Spider-Man (Justice) — Core Set starter deck" } as Deck;
    const told = Object.assign(new Map([...decks, ["starter:spidey-justice", named]]), { saved });
    const again = assignModelOf({ from: row().id, to: null }, stats, told, "en", {})!;
    expect(again.choices.at(-1)!.label).toBe("Spider-Man — Core Set starter deck · Justice");
    expect(picking.choices.map((c) => c.deckKey)).toEqual(["custom:brawl", "custom:tempo", "starter:spidey-justice"]);
    const asked = assignModelOf({ from: row().id, to: "starter:spidey-justice" }, stats, withPrecon, "en", {})!;
    expect(asked.confirm!.text).toContain("Count 5 games in Spider-Man (Justice)'s record?");
    // With no saved deck of the hero, the precon is still offered.
    const alone = Object.assign(new Map([["starter:spidey-justice", precon]]), { saved: [] });
    expect(deckActionsOf(row(), alone, options).map((a) => a.stop)).toContain(`assign:${row().id}`);
  });

  test("the choices and the aspect note are in the screen's language", () => {
    const stats = { decks: [row()], recordGames: { [row().id]: 5 } } as unknown as PlayerStats;
    const asked = assignModelOf({ from: row().id, to: "custom:brawl" }, stats, decks, "es", {})!;
    expect(asked.confirm!.note).toContain("Justicia");
    expect(asked.confirm!.note).toContain("Agresividad");
    const picking = assignModelOf({ from: row().id, to: null }, stats, decks, "es", {})!;
    expect(picking.choices[1]!.label).toBe("tempo · Justicia");
  });

  test("a precon is named in the screen's language, in the choice and in the question", () => {
    const precon = {
      ...deck("Spider-Man (Justice) — Core Set starter deck", "01001a"),
      source: { kind: "precon", starterDeckId: "spidey-justice" },
    } as unknown as Deck;
    const withPrecon = Object.assign(new Map([["starter:spidey-justice", precon]]), { saved: [] });
    const view = row({ identityCardId: "01001a" });
    const stats = { decks: [view], recordGames: { [view.id]: 5 } } as unknown as PlayerStats;
    const title = deckDisplayName(precon, "es");
    expect(title).not.toContain("starter deck");
    const picking = assignModelOf({ from: view.id, to: null }, stats, withPrecon, "es", {})!;
    expect(picking.choices[0]!.label).toBe(`${title} · Justicia`);
    const asked = assignModelOf({ from: view.id, to: "starter:spidey-justice" }, stats, withPrecon, "es", {})!;
    expect(asked.confirm!.text).toContain(title);
  });

  test("the as-played Showcase is read out by the words on it, then the row's", () => {
    const [showcase] = deckActionsOf(row(), decks, options);
    expect(showcase!.accessibleLabel).toBe("Showcase (as played on Jan 1, 2027): Spider-Man · Justice");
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

describe("a deck row's History button (#1827)", () => {
  const listed = { ...deck("tempo"), cards: [{ cardId: "a", quantity: 2 }] } as unknown as Deck;
  const withListed = (d: Deck) => Object.assign(new Map([["custom:tempo", d]]), { saved: [d] });
  const offered = (d: Deck, lists: DeckView["lists"]) =>
    deckActionsOf(row({ id: "custom:tempo", lists }), withListed(d), options).some(
      ({ stop }) => stop === "history:custom:tempo",
    );
  const played = (cardId: string, startedAt = 10, run: string | null = null): DeckView["lists"][number] => ({
    startedAt,
    run,
    list: { cards: [{ cardId: cardId as CardId, quantity: 2 }] },
  });

  test("is there for two lists, or one since changed, and not for a deck that never changed", () => {
    expect(offered(listed, [played("a")])).toBe(false);
    expect(offered(listed, [played("a"), played("b")])).toBe(true);
    expect(offered(listed, [played("b")])).toBe(true);
    // Games that recorded no list say nothing about a change.
    expect(offered(listed, [])).toBe(false);
  });

  test("counts a campaign played before an edit, and not the cards a campaign added", () => {
    const at = (updatedAt: number): Deck => ({ ...listed, updatedAt: new Date(updatedAt).toISOString() });
    expect(offered(at(100), [played("b", 10, "r1")])).toBe(true);
    const cards = [...listed.cards, { cardId: "r" as CardId, quantity: 1 }];
    expect(offered(at(5), [{ ...played("a", 10, "r1"), list: { cards } }])).toBe(false);
  });

  test("is there for every copy, so its record can be turned off", () => {
    expect(offered({ ...listed, lineage: lineageOfCopy(deck("brawl"), 1) }, [])).toBe(true);
  });
});

test("the question's model says when the choice could not be saved or undone (#1827)", () => {
  const stats = { decks: [row()], recordGames: { [row().id]: 5 } } as unknown as PlayerStats;
  const ask = (state: Parameters<typeof assignModelOf>[0]) => assignModelOf(state, stats, decks, "en", {})!.failed;
  expect(ask({ from: row().id, to: "custom:brawl" })).toBeUndefined();
  expect(ask({ from: row().id, to: "custom:brawl", failed: true })).toBe(true);
  expect(ask({ from: row().id, to: null, undoFailed: true })).toBe(true);
});
