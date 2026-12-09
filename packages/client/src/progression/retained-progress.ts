/**
 * Progress kept from games removed from history (#1159; the owner, 2026-12-09, option A): Past games' "Remove from
 * history" deletes a finished game for good, but never takes back what it earned. Before the delete, what progression
 * reads of each game is copied here, and `refreshUnlocks` reads the saves plus these rows (de-duplicated by game id), so
 * unlocks, first wins, champion points and achievements stay. Past games, Your stats, the per-card insights and the
 * results history keep reading the saves alone: the game leaves those.
 *
 * Stored in `localStorage` as `mc-retained-progress`: `{ <game id>: RetainedGame }`. It syncs like the other `mc-*`
 * progress keys, and sync merges two devices' values by game id (`sync/sync-merge.ts#mergeRetainedProgress`), so two
 * devices that each removed games keep both sets. Nothing ever removes an entry.
 *
 * A row is a save's summary row (`SaveMeta`) with the parts progression never reads left out, so it stays small (a
 * four-seat win with every counter set is under 5 KB, `retained-progress.test.ts`): no log, no baseline, no pack cards
 * or scripts (a pack keeps only the ids, names and achievements the mod achievements read), no deck lists, seed or
 * modular sets in the config, none of the summary's counters only the stats and per-card insights read, and a summary seat's deck only
 * for a win, once per card (the Extras card wins count a card once a won game). A new reader of one of those fields
 * must stop this module dropping it (see `DROPPED_SEAT_FIELDS`). The record syncs as one record, so a removal that
 * would take it past `RETAINED_PROGRESS_MAX_BYTES` is refused rather than kept on this device alone.
 */
import { isAdjustedSave, isLessonSave, type SaveMeta } from "../engine/game-storage.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const RETAINED_PROGRESS_KEY = "mc-retained-progress";

/**
 * The most the record may hold, in UTF-8 bytes: sync refuses a record over 512 KiB once sealed
 * (`MAX_RECORD_BYTES`, `sync-worker/src/sync-protocol.ts`), and sealing adds to it. Some 95 four-seat wins with every
 * counter set fit, or some 330 solo wins.
 */
export const RETAINED_PROGRESS_MAX_BYTES = 400 * 1024;

/** How keeping a removal's progress went: kept (or nothing to keep), not written, or refused for size. */
export type RetainResult = "kept" | "failed" | "full";

/** What progression reads of a removed game: a `SaveMeta` row, trimmed (see the module comment). */
export type RetainedGame = Pick<SaveMeta, "id" | "status" | "round" | "updatedAt" | "outcome" | "config"> &
  Partial<Pick<SaveMeta, "guided" | "adjusted" | "summary" | "roomPlay" | "campaignId" | "campaignNodeId">>;

const FINISHED: ReadonlySet<string> = new Set(["won", "lost", "tie", "abandoned"]);

/**
 * A seat summary's per-card and per-ally counters that only the stats and per-card insights read. Kept: the identity,
 * aspects, deck (Extras card wins), `defeated`, `satOut`, `allyDamage` and `starterDeckId`.
 */
const DROPPED_SEAT_FIELDS = [
  "plays",
  "damage",
  "thwart",
  "drawn",
  "resources",
  "deckId",
  "activations",
  "entered",
  "drawnCards",
  "paidWith",
  "discardedToPay",
  "bestTurn",
  "allyBlocks",
  "allyDiedBlocking",
  "deckName",
] as const;
/** The summary's own counters only the stats read. */
const DROPPED_SUMMARY_FIELDS = [
  "encounterRevealed",
  "hurtBy",
  "villains",
  "sideSchemes",
  "defeatedBy",
  "defeatedByCardId",
] as const;
/** A config seat's fields no progression reader reads (the deck list is the big one). */
const DROPPED_PLAYER_FIELDS = ["deck", "deckName", "identityPrinting"] as const;
/** The config's own fields no progression reader reads. */
const DROPPED_CONFIG_FIELDS = ["modularSetIds", "seed"] as const;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const without = (value: unknown, fields: readonly string[]): unknown => {
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = { ...value };
  for (const field of fields) delete out[field];
  return out;
};

/** An embedded pack, cut to what `isCustomSave` and the mod achievements (`embeddedPacksOf`) read. */
function slimPack(pack: unknown): unknown {
  if (!isRecord(pack)) return pack;
  const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isRecord) : []);
  return {
    id: pack.id,
    ...(pack.name !== undefined ? { name: pack.name } : {}),
    ...(pack.houseRule !== undefined ? { houseRule: true } : {}),
    scenarios: list(pack.scenarios).map((s) => ({ id: s.id })),
    decks: list(pack.decks).map((d) => ({ id: d.id, identityCardId: d.identityCardId })),
    ...(pack.achievements !== undefined ? { achievements: pack.achievements } : {}),
  };
}

/**
 * The row to keep for a game about to be removed; null for one that earns nothing (still in progress, a Try-it lesson,
 * an adjusted game), so it is not kept.
 */
export function retainedGameOf(meta: SaveMeta): RetainedGame | null {
  if (!FINISHED.has(meta.status) || isLessonSave(meta) || isAdjustedSave(meta)) return null;
  const config = {
    ...(without(meta.config, DROPPED_CONFIG_FIELDS) as SaveMeta["config"]),
    players: meta.config.players.map((seat) => without(seat, DROPPED_PLAYER_FIELDS)),
    ...(meta.config.packs ? { packs: meta.config.packs.map(slimPack) } : {}),
  } as SaveMeta["config"];
  const summary = meta.summary
    ? (() => {
        const trimmed = without(meta.summary, DROPPED_SUMMARY_FIELDS) as Record<string, unknown>;
        if (Array.isArray(meta.summary.seats)) {
          // The Extras card wins read a won game's decks, a card once a game; no reader reads another game's.
          const won = meta.status === "won";
          trimmed.seats = meta.summary.seats.map((seat) => {
            const kept = without(seat, DROPPED_SEAT_FIELDS);
            if (!isRecord(kept) || !Array.isArray(kept.deck)) return kept;
            return { ...kept, deck: won ? [...new Set(kept.deck)] : [] };
          });
        }
        return trimmed as unknown as SaveMeta["summary"];
      })()
    : meta.summary;
  return {
    id: meta.id,
    status: meta.status,
    round: meta.round,
    updatedAt: meta.updatedAt,
    outcome: meta.outcome,
    config,
    ...(meta.guided !== undefined ? { guided: meta.guided } : {}),
    ...(summary !== undefined ? { summary } : {}),
    ...(meta.roomPlay !== undefined ? { roomPlay: meta.roomPlay } : {}),
    ...(meta.campaignId != null ? { campaignId: meta.campaignId } : {}),
    ...(meta.campaignNodeId != null ? { campaignNodeId: meta.campaignNodeId } : {}),
  };
}

/** Whether a stored row looks like one this module wrote (a hand edit or a bad sync must not break progress). */
const isRetainedGame = (value: unknown): value is RetainedGame =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.status === "string" &&
  isRecord(value.config) &&
  typeof value.config.scenarioId === "string" &&
  Array.isArray(value.config.players);

/** The record's raw text, for the progress worker (it has no `localStorage`); null when absent or unreadable. */
export function readRetainedRaw(): string | null {
  try {
    return globalThis.localStorage?.getItem(RETAINED_PROGRESS_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The kept rows by game id in the record's text; empty when it is absent or not the expected shape. */
export function parseRetainedGames(raw: string | null | undefined): ReadonlyMap<string, RetainedGame> {
  if (!raw) return new Map();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return new Map();
    const out = new Map<string, RetainedGame>();
    for (const [id, game] of Object.entries(parsed)) {
      if (isRetainedGame(game) && game.id === id) out.set(id, game);
    }
    return out;
  } catch {
    return new Map();
  }
}

/** The kept rows by game id; empty when storage is unreadable or the record is not the expected shape. */
export function readRetainedGames(): ReadonlyMap<string, RetainedGame> {
  return parseRetainedGames(readRetainedRaw());
}

const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;

/**
 * Keeps what `metas` earned, before they are deleted. `kept` when the record holds them (or none of them earns
 * anything); `failed` when it could not be read or written (private mode, a full quota, a record that does not parse),
 * and `full` when it would grow past `RETAINED_PROGRESS_MAX_BYTES`: in both, nothing should be deleted.
 *
 * Every game passed here is still a save, so its row replaces one kept before (a removal whose delete failed, then a
 * summary backfilled since): the save is the newer reading. A row of a game no longer saved is never touched here, and
 * sync keeps the first row of each (`mergeRetainedProgress`). A stored row this module cannot read is written back
 * as it was, so a newer build's row survives an older one's removal.
 */
export function retainProgressOf(metas: readonly SaveMeta[]): RetainResult {
  let storage: Storage | undefined;
  let raw: string | null;
  try {
    storage = globalThis.localStorage;
    if (!storage) return "failed";
    raw = storage.getItem(RETAINED_PROGRESS_KEY);
  } catch {
    return "failed";
  }
  let stored: Record<string, unknown> = {};
  if (raw) {
    // A record that does not parse is not overwritten: it may be progress a fix can still read.
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return "failed";
      stored = parsed;
    } catch {
      return "failed";
    }
  }
  const next: Record<string, unknown> = { ...stored };
  let changed = false;
  for (const meta of metas) {
    const row = retainedGameOf(meta);
    if (!row) continue;
    const had = stored[meta.id];
    if (had !== undefined && JSON.stringify(had) === JSON.stringify(row)) continue;
    next[meta.id] = row;
    changed = true;
  }
  if (!changed) return "kept";
  const text = JSON.stringify(next);
  if (utf8Bytes(text) > RETAINED_PROGRESS_MAX_BYTES) return "full";
  try {
    storage.setItem(RETAINED_PROGRESS_KEY, text);
  } catch {
    return "failed";
  }
  notifySaveDataChanged("progress");
  return "kept";
}

/**
 * The saves plus the kept rows of games no longer saved, for the progression readers. A game both saved and kept (a
 * removal whose delete then kept it, or a sync that brought it back) counts once, as its save.
 */
export function withRetainedGames<T extends { readonly id?: string }>(
  saves: readonly T[],
  retained: ReadonlyMap<string, RetainedGame> = readRetainedGames(),
): (T | RetainedGame)[] {
  if (retained.size === 0) return [...saves];
  const saved = new Set(saves.map((save) => save.id));
  return [...saves, ...[...retained.values()].filter((row) => !saved.has(row.id))];
}
