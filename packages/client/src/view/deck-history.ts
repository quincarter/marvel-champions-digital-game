/**
 * A deck's history (issue #1827 §1.3): the versions it was played in, what changed in each, and the results of each.
 * Worked out from the card list every game recorded, so nothing logs edits: a version is one card list, in the order
 * they were first played (`deck-versions.ts` says what a campaign changes in it). An edit no game was played with
 * doesn't show, apart from the list the deck has now.
 *
 * A precon's game records no list: on a copy it is the precon as the copy recorded it, on the precon itself the list it
 * has now.
 *
 * Runs in the stats worker.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import type { Deck, DeckCardEntry } from "@mc/content";
import { resolveDeckAssignments, type AssignedKeys, type DeckAssignments } from "../platform/deck-assignments.js";
import { deckKeyOf, deckKeyToString, isMySeatIndex, rawDeckKeyOfSeat } from "./deck-attribution.js";
import { carriedKeysOf, lineageOf, listChangesOf, listKeyOf, type ListChanges } from "./deck-lineage.js";
import { filedListsOf } from "./deck-versions.js";
import { seatGamesOf, type SeatGame, type StatsNames } from "./player-stats-model.js";
import { resultsHistoryOf } from "./results-history.js";

export interface HistoryList {
  readonly cards: readonly DeckCardEntry[];
  /** Null for a game that did not record them. */
  readonly aspects: readonly string[] | null;
  readonly identityPrinting?: string;
}

/** Everything the fold needs besides the saves: the worker reads no storage. */
export interface DeckHistoryQuery {
  /** The record key of the deck, or of a row whose deck is gone. */
  readonly key: string;
  readonly assigned: AssignedKeys;
  /** The keys whose games the deck carries on, or would (`carriedKeysOf`). */
  readonly carried: Readonly<Record<string, number>>;
  /** Whether it does: its versions then hold those games too. */
  readonly keep: boolean;
  /** The list the deck has now; null for a deck that is gone. */
  readonly now: HistoryList | null;
  /** The decks it was copied from, nearest first, as they were then. */
  readonly from: readonly (HistoryList & { readonly key: string; readonly at: number })[];
}

export interface DeckVersion {
  /** Stable for the list: the same list is the same version on every device. */
  readonly id: string;
  /** Null when no list is known for it (a precon that is gone). */
  readonly list: HistoryList | null;
  readonly games: number;
  readonly wins: number;
  /** Card id to times played in its games, and to abilities used. */
  readonly plays: Readonly<Record<string, number>>;
  readonly activations: Readonly<Record<string, number>>;
  /** How many of its games were played with a deck this one was copied from, and how many in a campaign. */
  readonly carried: number;
  readonly campaign: number;
  /** When its first and last games ended, or null with none yet. */
  readonly playedFrom: number | null;
  readonly playedTo: number | null;
  /** The list the deck has now. */
  readonly current: boolean;
  /** The list of the deck it was copied from. */
  readonly parent: boolean;
  /** Games with no list of their own are in it: the precon may have been another list then. */
  readonly published: boolean;
  /** What changed from the version before it; null for the first. */
  readonly changes: (ListChanges & { readonly aspectsFrom: readonly string[] | null }) | null;
}

export interface DeckHistory {
  /** Any game of its own was begun, finished or not. */
  readonly started: boolean;
  /** When the newest game of the deck it was copied from began, as its row in Decks counts them (`copiedAt`). */
  readonly parentNewestStart: number | null;
  readonly own: { readonly games: number; readonly wins: number };
  /** The games it carries on, or would. */
  readonly carried: { readonly games: number; readonly wins: number };
  /** Oldest first. */
  readonly versions: readonly DeckVersion[];
  /** The names of the cards that changed, as the games' own packs give them: one may be removed since. */
  readonly cardNames: Readonly<Record<string, string>>;
}

const listOfDeck = (deck: HistoryList): HistoryList => ({
  cards: deck.cards,
  aspects: deck.aspects,
  ...(deck.identityPrinting !== undefined ? { identityPrinting: deck.identityPrinting } : {}),
});

/** The query for the record `key`, whose deck is `deck` (null once gone). */
export function historyQueryOf(
  key: string,
  deck: Deck | null,
  stored: DeckAssignments,
  isLive: (key: string) => boolean,
): DeckHistoryQuery {
  const line = deck && lineageOf(deck);
  return {
    key,
    assigned: resolveDeckAssignments(stored, isLive),
    carried: deck ? carriedKeysOf(deck, stored, isLive) : {},
    keep: line?.keep ?? false,
    now: deck && listOfDeck(deck),
    from: (line?.from ?? []).map((ancestor) => ({ ...listOfDeck(ancestor), key: ancestor.key, at: ancestor.at })),
  };
}

const sameAspects = (a: readonly string[], b: readonly string[]): boolean =>
  [...a].sort().join() === [...b].sort().join();
const UNKNOWN = "unknown";

interface Filed extends SeatGame {
  readonly carried: boolean;
}

interface Version {
  readonly id: string;
  list: HistoryList | null;
  readonly games: Filed[];
  published: boolean;
}

const tallyOf = (games: readonly SeatGame[]) => ({
  games: games.length,
  wins: games.filter((game) => game.won).length,
});

const sumOf = (games: readonly SeatGame[], counts: "plays" | "activations"): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const game of games) for (const [id, n] of Object.entries(game[counts])) out[id] = (out[id] ?? 0) + n;
  return out;
};

export function deckHistoryOf(saves: readonly SaveMeta[], names: StatsNames, query: DeckHistoryQuery): DeckHistory {
  const ownerOf = (raw: string): string => query.assigned[raw] ?? raw;
  const seats = seatGamesOf(saves, names);
  const own = seats.filter((game) => ownerOf(game.raw) === query.key).map((game) => ({ ...game, carried: false }));
  const ownSaves = new Set(own.map((game) => game.saveId));
  const taken = new Set<string>();
  const carried = seats
    .filter(
      ({ raw, saveId, startedAt }) =>
        ownerOf(raw) !== query.key &&
        startedAt < (query.carried[raw] ?? -Infinity) &&
        !ownSaves.has(saveId) &&
        !taken.has(saveId) &&
        taken.add(saveId),
    )
    .map((game) => ({ ...game, carried: true }));
  const filed: Filed[] = [...own, ...(query.keep ? carried : [])].sort((a, b) => a.startedAt - b.startedAt);

  const versions = new Map<string, Version>();
  const versionOf = (list: HistoryList | null): Version => {
    const id = list ? listKeyOf(list) : UNKNOWN;
    const had = versions.get(id);
    if (had) {
      if (had.list && !had.list.aspects) had.list = list;
      return had;
    }
    const made: Version = { id, list, games: [], published: false };
    versions.set(id, made);
    return made;
  };
  const parent = query.keep ? query.from[0] : undefined;
  // A game with no list: the precon as a copy recorded it, else the one the deck has now.
  const unlisted = (raw: string): HistoryList | null => {
    const copied = raw.startsWith("starter:") ? query.from.find((ancestor) => ancestor.key === raw) : undefined;
    return copied ?? (raw === query.key ? query.now : null);
  };
  const filedLists = filedListsOf<HistoryList>(
    filed.map((game) => ({ list: game.list ?? unlisted(game.raw), removed: game.removed })),
    [...(query.now ? [query.now] : []), ...(query.keep ? query.from : [])],
  );
  filed.forEach((game, at) => {
    const version = versionOf(filedLists[at]!);
    version.games.push(game);
    if (!game.list && game.raw.startsWith("starter:")) version.published = true;
  });
  if (parent) versionOf(parent);
  if (query.now) versionOf(query.now).list = query.now;

  const currentId = query.now && listKeyOf(query.now);
  const parentId = parent && listKeyOf(parent);
  /** A list no game was played with stands where it came: the parent's at the copy, the deck's own last. */
  const placeOf = (version: Version): number =>
    version.games.length > 0
      ? Math.min(...version.games.map((game) => game.startedAt))
      : version.id === parentId
        ? parent!.at
        : Infinity;
  const ordered = [...versions.values()]
    .map((version) => ({ version, place: placeOf(version) }))
    .sort((a, b) => (a.place === b.place ? 0 : a.place - b.place))
    .map(({ version }) => version);

  const shown = ordered.map((version, at): DeckVersion => {
    const before = ordered[at - 1]?.list;
    const ends = version.games.map((game) => game.at);
    return {
      id: version.id,
      list: version.list,
      ...tallyOf(version.games),
      plays: sumOf(version.games, "plays"),
      activations: sumOf(version.games, "activations"),
      carried: version.games.filter((game) => game.carried).length,
      campaign: version.games.filter((game) => game.campaignId !== null).length,
      playedFrom: ends.length > 0 ? Math.min(...ends) : null,
      playedTo: ends.length > 0 ? Math.max(...ends) : null,
      current: version.id === currentId,
      parent: version.id === parentId,
      published: version.published,
      changes:
        before && version.list
          ? {
              ...listChangesOf(before, version.list),
              aspectsFrom:
                before.aspects && version.list.aspects && !sameAspects(before.aspects, version.list.aspects)
                  ? before.aspects
                  : null,
            }
          : null,
    };
  });
  return {
    started: saves.some((meta) =>
      meta.config.players.some((_, index) => {
        if (!isMySeatIndex(meta, index)) return false;
        const precons = names.forSave?.(meta) ?? names;
        const raw = rawDeckKeyOfSeat(meta, index, (id) => precons.starterDeck(id) !== undefined);
        return raw !== null && ownerOf(raw) === query.key;
      }),
    ),
    parentNewestStart: query.from[0] ? newestStartOf(saves, names, query.assigned, query.from[0].key) : null,
    own: tallyOf(own),
    carried: tallyOf(carried),
    versions: shown,
    cardNames: Object.fromEntries(
      shown
        .flatMap(({ changes }) => [...(changes?.added ?? []), ...(changes?.removed ?? [])])
        .flatMap(({ cardId }) => {
          const name = names.cardName(cardId);
          return name === undefined ? [] : [[cardId, name] as const];
        }),
    ),
  };
}

/** When the newest game of the record `key` began: the same number Duplicate in Decks dates a copy by. */
const newestStartOf = (
  saves: readonly SaveMeta[],
  names: StatsNames,
  assigned: AssignedKeys,
  key: string,
): number | null =>
  resultsHistoryOf(saves, (id) => names.starterDeck(id) !== undefined, { assigned, carries: {} }).decks.find(
    (record) => deckKeyToString(record.key) === key,
  )?.newestStart ?? null;

/** The record key of `deck`, as the Decks tab files it. */
export const historyKeyOf = (deck: Pick<Deck, "id" | "source">): string => deckKeyToString(deckKeyOf(deck));
