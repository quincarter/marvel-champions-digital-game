/**
 * Progress kept from games removed from history (#1159; the owner, 2026-12-09, option A): Past games' "Remove from
 * history" deletes a finished game for good, but never takes back what it earned. Before the delete, what progression
 * reads of each game is copied here, and `refreshUnlocks` reads the saves plus these rows (de-duplicated by game id),
 * so unlocks, first wins, champion points and achievements stay. Past games, Your stats, the per-card insights and the
 * results history keep reading the saves alone: the game leaves those.
 *
 * Stored in `localStorage` one key per game, `mc-retained-progress:<game id>` (`retainedKeyOf`), the game's row as
 * JSON. Each key is its own sync record (`ls:mc-retained-progress:<id>`; sync hashes a logical key into the record id,
 * so the ":" and the game id need no escaping), so two devices that each removed different games keep both sets, and
 * no record grows with the history: a row is a few KB, far under sync's 512 KiB per record (`MAX_RECORD_BYTES`,
 * `sync-worker/src/sync-protocol.ts`). Nothing in this module or in Past games removes a key; only a sync join's
 * "Use the synced saves" (replace) deletes this device's kept rows with its other saves (`keysToReplace`,
 * `sync/join-preview.ts`), and the joining prompt says so. A row is rewritten only while its game is still saved (see
 * `retainProgressOf`), so two devices may hold different rows for one game: sync keeps the newer reading of the save,
 * the same in either order (`mergeRetainedRow`, `sync/sync-merge.ts`).
 *
 * A row is a save's summary row (`SaveMeta`) with the parts progression never reads left out, so it stays small (a
 * four-seat win with every counter set is under 5 KB, `retained-progress.test.ts`): no log, no baseline, no pack cards
 * or scripts (a pack keeps only the ids, names and achievements the mod achievements read), no deck lists, seed or
 * modular sets in the config, none of the summary's counters only the stats and per-card insights read, and a summary
 * seat's deck only for a win, once per card (the Extras card wins count a card once a won game). A new reader of one
 * of those fields must stop this module dropping it (see `DROPPED_SEAT_FIELDS`).
 */
import { isAdjustedSave, isLessonSave, type SaveMeta } from "../engine/game-storage.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

/** Every kept game's `localStorage` key starts with this; the game id follows. */
export const RETAINED_PROGRESS_PREFIX = "mc-retained-progress:";

/** The `localStorage` key that keeps `gameId`'s row. */
export const retainedKeyOf = (gameId: string): string => `${RETAINED_PROGRESS_PREFIX}${gameId}`;

/** How keeping a removal's progress went: kept (or nothing to keep), or not written. */
export type RetainResult = "kept" | "failed";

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
  "damageBy",
  "thwartBy",
  "costSaved",
  "playedFree",
] as const;
/** The summary's own counters only the stats read. */
const DROPPED_SUMMARY_FIELDS = [
  "encounterRevealed",
  "hurtBy",
  "villains",
  "sideSchemes",
  "defeatedBy",
  "defeatedByCardId",
  "wonBy",
] as const;
/** A config seat's fields no progression reader reads (the deck lists are the big ones). */
const DROPPED_PLAYER_FIELDS = ["deck", "ownList", "deckName", "identityPrinting", "ownPrinting"] as const;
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

/**
 * The raw text of every kept game's key, in key order, for the progress worker (it has no `localStorage`); empty when
 * there are none or storage is unreadable.
 */
export function readRetainedRaw(): string[] {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return [];
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(RETAINED_PROGRESS_PREFIX)) keys.push(key);
    }
    const out: string[] = [];
    for (const key of keys.sort()) {
      const raw = storage.getItem(key);
      if (raw !== null) out.push(raw);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * The kept rows by game id in the keys' texts; a text that is not a row is skipped, and a repeated id keeps the first.
 */
export function parseRetainedGames(raws: readonly string[] | null | undefined): ReadonlyMap<string, RetainedGame> {
  const out = new Map<string, RetainedGame>();
  for (const raw of raws ?? []) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRetainedGame(parsed) && !out.has(parsed.id)) out.set(parsed.id, parsed);
    } catch {
      // A hand edit or a bad sync must not break progress: the other rows still count.
    }
  }
  return out;
}

/** The kept rows by game id; empty when storage is unreadable or no key holds a row. */
export function readRetainedGames(): ReadonlyMap<string, RetainedGame> {
  return parseRetainedGames(readRetainedRaw());
}

/**
 * Keeps what `metas` earned, before they are deleted: each game's row goes in its own key (`retainedKeyOf`). `kept`
 * when every row is written (or none of them earns anything); `failed` when storage could not be read or a write failed
 * (private mode, a full quota). On a failure the keys this call wrote are put back as they were, and nothing should be
 * deleted.
 *
 * Every game passed here is still a save, so its row replaces one kept before (a removal whose delete failed, then a
 * summary backfilled since): the save is the newer reading. A key of a game no longer saved is never touched here.
 *
 * Sync: the rows are written before the caller deletes the games, so every sync snapshot that sees a game's delete
 * also sees its row, and both go up in the same push (the snapshot reads every `mc-*` key and every save on each run,
 * `sync/sync-local.ts`). A run between the write and the delete only sends the row early.
 */
export function retainProgressOf(metas: readonly SaveMeta[]): RetainResult {
  let storage: Storage | undefined;
  try {
    storage = globalThis.localStorage;
  } catch {
    return "failed";
  }
  if (!storage) return "failed";
  const written: { key: string; before: string | null }[] = [];
  const undo = (): void => {
    for (const { key, before } of written.reverse()) {
      try {
        if (before === null) storage.removeItem(key);
        else storage.setItem(key, before);
      } catch {
        // Best effort: a row left behind only keeps progress of a game that is still saved, which counts once.
      }
    }
  };
  for (const meta of metas) {
    const row = retainedGameOf(meta);
    if (!row) continue;
    const key = retainedKeyOf(meta.id);
    const text = JSON.stringify(row);
    try {
      const before = storage.getItem(key);
      if (before === text) continue;
      storage.setItem(key, text);
      written.push({ key, before });
    } catch {
      undo();
      return "failed";
    }
  }
  if (written.length > 0) notifySaveDataChanged("progress");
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
