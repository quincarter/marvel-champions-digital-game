/**
 * A deck's history (issue #1827 §1.3): the versions it was played in, what changed in each, and the results of each.
 * Worked out from the card list every game recorded, so nothing logs edits: a version is one card list (and aspects), in
 * the order they were first played. An edit no game was played with doesn't show, apart from the list the deck has now.
 *
 * **Two kinds of game say less than their list.** A campaign plays its own copy of the deck, with rewards added along
 * the way, so a run is filed whole under the version its first game is closest to (a version of its own when none is
 * within `KEEP_RECORD_CHANGES`). A precon's game records no list: on a
 * copy it is the precon as the copy recorded it, on the precon itself the list it has now.
 *
 * Runs in the stats worker.
 */
import type { SaveMeta } from "../engine/game-storage.js";
import type { Deck, DeckCardEntry } from "@mc/content";
import { resolveDeckAssignments, type AssignedKeys, type DeckAssignments } from "../platform/deck-assignments.js";
import { deckKeyOf, deckKeyToString, isMySeatIndex, rawDeckKeyOfSeat } from "./deck-attribution.js";
import {
  carriedKeysOf,
  KEEP_RECORD_CHANGES,
  lineageOf,
  listChangesOf,
  versionKeyOf,
  type ListChanges,
} from "./deck-lineage.js";
import { seatGamesOf, type SeatGame, type StatsNames } from "./player-stats-model.js";

export interface HistoryList {
  readonly cards: readonly DeckCardEntry[];
  readonly aspects: readonly string[];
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
  /** When the newest game of the deck it was copied from began (`copiedAt`). */
  readonly parentNewestStart: number | null;
  readonly own: { readonly games: number; readonly wins: number };
  /** The games it carries on, or would. */
  readonly carried: { readonly games: number; readonly wins: number };
  /** Oldest first. */
  readonly versions: readonly DeckVersion[];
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

const aspectsKeyOf = (list: HistoryList): string => [...list.aspects].sort().join("+");
const UNKNOWN = "unknown";

interface Filed extends SeatGame {
  readonly carried: boolean;
}

interface Version {
  readonly id: string;
  readonly list: HistoryList | null;
  readonly games: Filed[];
  published: boolean;
}

const tallyOf = (games: readonly SeatGame[]) => ({
  games: games.length,
  wins: games.filter((game) => game.won).length,
});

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
    const id = list ? versionKeyOf(list) : UNKNOWN;
    const had = versions.get(id);
    if (had) return had;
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

  for (const game of filed) {
    if (game.list && game.campaignId !== null) continue;
    const version = versionOf(game.list ?? unlisted(game.raw));
    version.games.push(game);
    if (!game.list) version.published = true;
  }
  const known = (): HistoryList[] => [
    ...(query.now ? [query.now] : []),
    ...(query.keep ? query.from : []),
    ...[...versions.values()].flatMap((version) => version.list ?? []),
  ];
  const runs = new Map<string, HistoryList>();
  for (const game of filed) {
    if (!game.list || game.campaignId === null) continue;
    const run = `${game.campaignId}|${game.raw}`;
    let list = runs.get(run);
    if (!list) {
      const played = game.list;
      const near = known()
        .filter((other) => aspectsKeyOf(other) === aspectsKeyOf(played))
        .map((other) => ({ other, count: listChangesOf(other, played).count }))
        .sort((a, b) => a.count - b.count)[0];
      // Too far from every known version to be one of them with a few rewards: the run has a version of its own.
      list = near && near.count <= KEEP_RECORD_CHANGES ? near.other : played;
      runs.set(run, list);
    }
    versionOf(list).games.push(game);
  }
  if (parent) versionOf(parent);
  if (query.now) versionOf(query.now);

  const currentId = query.now && versionKeyOf(query.now);
  const parentId = parent && versionKeyOf(parent);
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

  return {
    started: saves.some((meta) =>
      meta.config.players.some((_, index) => {
        if (!isMySeatIndex(meta, index)) return false;
        const precons = names.forSave?.(meta) ?? names;
        const raw = rawDeckKeyOfSeat(meta, index, (id) => precons.starterDeck(id) !== undefined);
        return raw !== null && ownerOf(raw) === query.key;
      }),
    ),
    parentNewestStart: seats
      .filter((game) => game.raw === query.from[0]?.key)
      .reduce<number | null>((newest, game) => Math.max(newest ?? game.startedAt, game.startedAt), null),
    own: tallyOf(own),
    carried: tallyOf(carried),
    versions: ordered.map((version, at): DeckVersion => {
      const before = ordered[at - 1]?.list;
      const ends = version.games.map((game) => game.at);
      return {
        id: version.id,
        list: version.list,
        ...tallyOf(version.games),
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
                aspectsFrom: aspectsKeyOf(before) === aspectsKeyOf(version.list) ? null : before.aspects,
              }
            : null,
      };
    }),
  };
}

/** The record key of `deck`, as the Decks tab files it. */
export const historyKeyOf = (deck: Pick<Deck, "id" | "source">): string => deckKeyToString(deckKeyOf(deck));
