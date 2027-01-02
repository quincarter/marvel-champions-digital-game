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

  test("a parent never played with the copied list still shows what the copy changed", () => {
    const history = historyOf([game("c", 70, B)], copy);
    expect(rows(history)).toEqual([
      [0, 0, null],
      [1, 1, ["x1", "c1"]],
    ]);
  });
});

describe("deckHistoryOf: games that say less than their list (#1827)", () => {
  const inRun = (start: number, cards: readonly string[], run = "r1"): SaveMeta =>
    game("d", start, cards, { campaignId: run });
  const since = (at: number): Partial<Deck> => ({ updatedAt: new Date(at).toISOString() });

  test("a campaign played before the deck was edited is a version of its own, not the list made later", () => {
    const history = historyOf([inRun(20, A), inRun(30, [...A, "reward"])], deckOf("d", B, since(100)));
    expect(rows(history)).toEqual([
      [2, 2, null],
      [0, 0, ["x1", "c1"]],
    ]);
    // Cards only taken out since: still not the list it has now.
    const cut = historyOf([inRun(20, A)], deckOf("d", A.slice(1), since(100)));
    expect(rows(cut).map(([games]) => games)).toEqual([1, 0]);
  });

  test("a campaign is the newest list it can have grown from, or exactly the one it was played with", () => {
    const more = [...A, "x1"];
    const saves = [game("d", 10), game("d", 20, more), inRun(30, [...more, "reward"]), inRun(40, A, "r2")];
    expect(rows(historyOf(saves, deckOf("d", more, since(15)))).map(([games]) => games)).toEqual([2, 2]);
  });

  test("a campaign is filed whole under the version it grew from, rewards and all", () => {
    const history = historyOf(
      [game("d", 10), inRun(20, [...A, "reward1"]), inRun(30, [...A, "reward1", "reward2"])],
      deckOf("d", A),
    );
    expect(history.versions.map((v) => [v.games, v.campaign])).toEqual([[3, 2]]);
  });

  test("a campaign too far from every version is one of its own", () => {
    const far = ["y1", "y2", "y3", "y4", "y5", "y6", "c7", "c8"];
    const history = historyOf([inRun(20, far), inRun(30, [...far, "reward"])], deckOf("d", A));
    expect(history.versions.map((v) => [v.games, v.campaign])).toEqual([
      [2, 2],
      [0, 0],
    ]);
  });

  test("a precon's games are its published list, on its own row and on a copy's", () => {
    const precon = deckOf("pre", A, { source: { kind: "precon", starterDeckId: "pre" } as never });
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
});
