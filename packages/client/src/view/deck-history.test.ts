import { describe, expect, test } from "vitest";
import type { CardId, Deck, DeckId } from "@mc/content";
import { SAVE_SCHEMA, type SaveMeta } from "../engine/game-storage.js";
import { deckHistoryOf, historyQueryOf, type DeckHistory } from "./deck-history.js";
import { lineageOfCopy, withRecordKept } from "./deck-lineage.js";
import type { StatsNames } from "./player-stats-model.js";

const NAMES: StatsNames = {
  cardName: (id) => id,
  cardType: () => "event",
  cardAspect: () => "justice",
  scenarioName: () => "Rhino",
  starterDeck: (id) => (id === "pre" ? { identityCardId: "spidey", aspects: ["justice"] } : undefined),
};
const A = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"];
const B = [...A.slice(1), "x1"];

const deckOf = (id: string, cards: readonly string[], extra: Partial<Deck> = {}): Deck =>
  ({
    id: id as DeckId,
    name: id,
    identityCardId: "spidey" as CardId,
    aspects: ["justice"],
    cards: cards.map((cardId) => ({ cardId: cardId as CardId, quantity: 1 })),
    poolVersion: "1",
    source: { kind: "userBuilt", createdAt: "" },
    ...extra,
  }) as Deck;

let nextId = 0;
/** A game of `deckId` begun at `start`, with `cards`; `pre` is the precon, dealt by its id. */
function game(deckId: string, start: number, cards: readonly string[] = A, extra: Partial<SaveMeta> = {}): SaveMeta {
  return {
    id: `g${nextId++}`,
    schema: SAVE_SCHEMA,
    config: {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [
        deckId === "pre"
          ? { starterDeckId: "pre" }
          : { identityCardId: "spidey", deck: cards, aspects: ["justice"], deckId },
      ],
      seed: 1,
    },
    createdAt: start,
    updatedAt: start + 1,
    status: "won",
    round: 5,
    commandCount: 1,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
    ...extra,
  } as unknown as SaveMeta;
}
const lost = { status: "lost" } as const;
const historyOf = (saves: readonly SaveMeta[], deck: Deck, key = `custom:${deck.id as string}`): DeckHistory =>
  deckHistoryOf(
    saves,
    NAMES,
    historyQueryOf(key, deck, {}, () => true),
  );
const rows = (history: DeckHistory) =>
  history.versions.map((v) => [
    v.games,
    v.wins,
    v.changes && [v.changes.added.map((c) => c.cardId).join(), v.changes.removed.map((c) => c.cardId).join()],
  ]);

describe("deckHistoryOf: a deck edited in place (#1827)", () => {
  test("one version per list, in the order first played, each against the one before", () => {
    const history = historyOf([game("d", 30, B), game("d", 10), game("d", 20, [...A].reverse(), lost)], deckOf("d", B));
    expect(rows(history)).toEqual([
      [2, 1, null],
      [1, 1, ["x1", "c1"]],
    ]);
    expect(history.versions.map((v) => v.current)).toEqual([false, true]);
    expect(history.own).toEqual({ games: 3, wins: 2 });
  });

  test("each version counts the cards its own games played, and the cards changed keep their names", () => {
    const seat = {
      identityCardId: "spidey",
      aspects: ["justice"],
      deckId: "d",
      plays: { c2: 2 },
      activations: { c3: 1 },
    };
    const summed = (meta: SaveMeta): SaveMeta => ({ ...meta, summary: { seats: [seat] } }) as unknown as SaveMeta;
    const history = historyOf([summed(game("d", 10)), summed(game("d", 20)), summed(game("d", 30, B))], deckOf("d", B));
    expect(history.versions.map((v) => [v.plays, v.activations])).toEqual([
      [{ c2: 4 }, { c3: 2 }],
      [{ c2: 2 }, { c3: 1 }],
    ]);
    expect(history.cardNames).toEqual({ x1: "x1", c1: "c1" });
  });

  test("going back to an old list adds to that version, and every game is in exactly one", () => {
    const history = historyOf([game("d", 10), game("d", 20, B), game("d", 30)], deckOf("d", A));
    expect(rows(history).map(([games]) => games)).toEqual([2, 1]);
    expect(history.versions[0]!.current).toBe(true);
  });

  test("the list it has now stands last while no game was played with it", () => {
    const history = historyOf([game("d", 10)], deckOf("d", B));
    expect(rows(history)).toEqual([
      [1, 1, null],
      [0, 0, ["x1", "c1"]],
    ]);
    expect(history.versions[1]).toMatchObject({ current: true, playedFrom: null });
  });

  test("a changed list says which aspect it had before", () => {
    const history = historyOf([game("d", 10)], deckOf("d", B, { aspects: ["aggression"] }));
    expect(history.versions[1]!.changes!.aspectsFrom).toEqual(["justice"]);
  });

  test("a game that recorded no aspects is the same version, and changed none", () => {
    const old = game("d", 10);
    const { aspects: _unrecorded, ...seat } = old.config.players[0] as never as { aspects: unknown };
    const older = { ...old, config: { ...old.config, players: [seat] } } as unknown as SaveMeta;
    expect(rows(historyOf([older, game("d", 20)], deckOf("d", A)))).toEqual([[2, 2, null]]);
    expect(historyOf([older], deckOf("d", B)).versions[1]!.changes!.aspectsFrom).toBeNull();
  });

  test("a card replaced for one game is no version: the deck's own list is the one it was played with", () => {
    const swapped = game("d", 10, B);
    const players = [{ ...swapped.config.players[0]!, ownList: A }];
    const saves = [{ ...swapped, config: { ...swapped.config, players } } as SaveMeta];
    expect(rows(historyOf(saves, deckOf("d", A)))).toEqual([[1, 1, null]]);
  });

  test("a printing a pack's option left out of the game is still the deck's", () => {
    const played = game("d", 10);
    const players = [{ ...played.config.players[0]!, ownPrinting: "x.lost" }];
    const saves = [{ ...played, config: { ...played.config, players } } as SaveMeta];
    expect(rows(historyOf(saves, deckOf("d", A, { identityPrinting: "x.lost" as CardId })))).toEqual([[1, 1, null]]);
  });

  test("a deck with no printing of its own has none, whatever its campaign seat was signed with", () => {
    const played = game("d", 10);
    const players = [{ ...played.config.players[0]!, identityPrinting: "x.lost", ownPrinting: null }];
    const saves = [{ ...played, config: { ...played.config, players } } as SaveMeta];
    expect(rows(historyOf(saves, deckOf("d", A)))).toEqual([[1, 1, null]]);
  });

  test("a game of the player's own deck with no recorded list is not called a precon's", () => {
    const unlisted = game("d", 10);
    const { deck: _deck, ...seat } = unlisted.config.players[0] as unknown as { deck: unknown };
    const saves = [{ ...unlisted, config: { ...unlisted.config, players: [seat] } } as unknown as SaveMeta];
    expect(historyOf(saves, deckOf("d", A)).versions).toMatchObject([{ games: 1, published: false }]);
  });

  test("a game still being played makes it started, and counts nowhere", () => {
    const history = historyOf([game("d", 10, A, { status: "active", outcome: null })], deckOf("d", A));
    expect(history).toMatchObject({ started: true, own: { games: 0 } });
    expect(historyOf([], deckOf("d", A)).started).toBe(false);
  });

  test("a deck that is gone still has the versions its games recorded", () => {
    const query = historyQueryOf("custom:gone", null, {}, () => false);
    const history = deckHistoryOf([game("gone", 10), game("gone", 20, B)], NAMES, query);
    expect(rows(history).map(([games]) => games)).toEqual([1, 1]);
    expect(history.versions.some((v) => v.current)).toBe(false);
  });
});

describe("deckHistoryOf: a copy (#1827)", () => {
  const parent = deckOf("p", A);
  const copy = deckOf("c", B, { lineage: lineageOfCopy(parent, 50) });
  const saves = [game("p", 10), game("p", 20, A, lost), game("p", 60), game("c", 70, B)];

  test("starts from its parent's games before the copy, marked as the parent's", () => {
    const history = historyOf(saves, copy);
    expect(rows(history)).toEqual([
      [2, 1, null],
      [1, 1, ["x1", "c1"]],
    ]);
    expect(history.versions.map((v) => [v.carried, v.parent, v.current])).toEqual([
      [2, true, false],
      [0, false, true],
    ]);
    expect(history).toMatchObject({ own: { games: 1 }, carried: { games: 2, wins: 1 }, parentNewestStart: 60 });
  });

  test("with its record started fresh: its own versions alone, and still what it could carry", () => {
    const history = historyOf(saves, withRecordKept(copy, false));
    expect(rows(history)).toEqual([[1, 1, null]]);
    expect(history.carried).toEqual({ games: 2, wins: 1 });
  });

  test("is dated after every game its parent's row counts, one still being played too", () => {
    const active = game("p", 90, A, { status: "active", outcome: null });
    expect(historyOf([...saves, active], copy).parentNewestStart).toBe(90);
    expect(historyOf([], copy).parentNewestStart).toBeNull();
  });

  test("a parent never played with the copied list still shows what the copy changed", () => {
    const history = historyOf([game("c", 70, B)], copy);
    expect(rows(history)).toEqual([
      [0, 0, null],
      [1, 1, ["x1", "c1"]],
    ]);
  });
});

describe("deckHistoryOf: a campaign's games (#1827)", () => {
  type Campaign = { readonly granted?: readonly string[]; readonly removed?: readonly unknown[] };
  /** A game of a run: `granted` is in its list, as the campaign deals it. */
  const inRun = (start: number, cards: readonly string[], { granted = [], removed }: Campaign = {}): SaveMeta => {
    const meta = game("d", start, [...cards, ...granted], { campaignId: "r1" });
    const campaign = { seats: [{ grantedCardIds: granted }], ...(removed ? { removedFromCampaign: removed } : {}) };
    return { ...meta, config: { ...meta.config, campaign } } as unknown as SaveMeta;
  };
  const savedAt = (at: number): Partial<Deck> => ({ updatedAt: new Date(at).toISOString() });
  const counts = (history: DeckHistory) => history.versions.map((v) => [v.games, v.campaign, v.current]);

  test("count for the deck's own list, whatever the run gave by then and whenever the deck was last saved", () => {
    const run = [
      inRun(20, A, { granted: ["reward1"] }),
      inRun(30, A, { granted: ["reward1", "reward2"] }),
      inRun(40, A, { granted: ["reward2"] }),
    ];
    // A rename or the record switch saves the deck again, and its list is the same.
    for (const at of [1, 25, 100]) expect(counts(historyOf(run, deckOf("d", A, savedAt(at))))).toEqual([[3, 3, true]]);
  });

  test("a reward the deck has a copy of already is one copy more, not the deck's own", () => {
    expect(counts(historyOf([inRun(20, A, { granted: ["c1"] })], deckOf("d", A)))).toEqual([[1, 1, true]]);
  });

  test("with a card replaced as the run was signed count for the deck's own list, rewards left out", () => {
    const meta = inRun(20, B, { granted: ["reward1"] });
    const players = [{ ...meta.config.players[0]!, ownList: [...A, "reward1"] }];
    const replaced = { ...meta, config: { ...meta.config, players } } as SaveMeta;
    expect(counts(historyOf([replaced], deckOf("d", A)))).toEqual([[1, 1, true]]);
  });

  test("count for the new list once the deck is loaded again along the way, and for the old one before", () => {
    const run = [inRun(20, A, { granted: ["reward1"] }), inRun(30, B, { granted: ["reward1"] })];
    expect(counts(historyOf(run, deckOf("d", B, savedAt(100))))).toEqual([
      [1, 1, false],
      [1, 1, true],
    ]);
  });

  test("of its parent's run stay one version on a copy made along the way, rewards left out", () => {
    const run = [inRun(20, A, { granted: ["reward1"] }), inRun(30, A, { granted: ["reward1", "reward2"] })];
    const copy = deckOf("c", B, { lineage: lineageOfCopy(deckOf("d", A, savedAt(25)), 50) });
    expect(historyOf(run, copy).versions.map((v) => [v.games, v.parent, v.changes?.added.length])).toEqual([
      [2, true, undefined],
      [0, false, 1],
    ]);
  });

  test("with a card removed count for the list it was removed from, and a card added in its place is an edit", () => {
    const removed = [{ cardId: "c1" }];
    const short = inRun(30, A.slice(1), { granted: ["reward1"], removed });
    expect(counts(historyOf([inRun(20, A), short], deckOf("d", A)))).toEqual([[2, 2, true]]);
    // Before any other game of it: the list the deck still has.
    expect(counts(historyOf([short], deckOf("d", A)))).toEqual([[1, 1, true]]);
    expect(counts(historyOf([inRun(20, A), inRun(30, B, { removed })], deckOf("d", A)))).toEqual([
      [1, 1, true],
      [1, 1, false],
    ]);
    // One face of it removed: no deck lost the card.
    const faced = inRun(20, A.slice(1), { removed: [{ cardId: "c1", face: "c1b" }] });
    expect(counts(historyOf([faced], deckOf("d", A)))).toEqual([
      [1, 1, false],
      [0, 0, true],
    ]);
  });

  test("of a save from before campaigns named their rewards count for the list it has", () => {
    const old = game("d", 20, [...A, "reward1"], { campaignId: "r1" });
    expect(counts(historyOf([old], deckOf("d", A)))).toEqual([
      [1, 1, false],
      [0, 0, true],
    ]);
  });
});

describe("deckHistoryOf: a precon's games (#1827)", () => {
  const precon = deckOf("pre", A, { source: { kind: "precon", starterDeckId: "pre" } as never });

  test("are its published list, on its own row and on a copy's", () => {
    const saves = [game("pre", 10), game("pre", 20)];
    expect(historyOf(saves, precon, "starter:pre").versions).toMatchObject([
      { games: 2, published: true, current: true },
    ]);
    // A release changed the precon since: the copy still shows the list it was made from.
    const copy = deckOf("c", B, { lineage: lineageOfCopy(precon, 50) });
    expect(rows(historyOf(saves, copy))).toEqual([
      [2, 2, null],
      [0, 0, ["x1", "c1"]],
    ]);
  });
  test("dealt as a list are the same version, whatever printing a pack's option gave it", () => {
    const meta = game("pre", 20);
    const seat = { identityCardId: "spidey", deck: A, aspects: ["justice"], deckId: "pre", identityPrinting: "lost" };
    const dealt = { ...meta, config: { ...meta.config, players: [seat] } } as unknown as SaveMeta;
    expect(rows(historyOf([game("pre", 10), dealt], precon, "starter:pre"))).toEqual([[2, 2, null]]);
  });
});
