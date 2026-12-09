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
 * A row is a save's summary row (`SaveMeta`) with the parts progression never reads left out, so it stays small: no
 * log, no baseline, no pack cards or scripts (a pack keeps only the ids, names and achievements the mod achievements
 * read), no deck lists in the seats' config, and none of the summary's per-card counters only the stats read. A new
 * achievement that reads one of those fields must stop this module dropping it (see `DROPPED_SEAT_FIELDS`).
 */
import { isAdjustedSave, isLessonSave, type SaveMeta } from "../engine/game-storage.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const RETAINED_PROGRESS_KEY = "mc-retained-progress";

/** What progression reads of a removed game: a `SaveMeta` row, trimmed (see the module comment). */
export type RetainedGame = Pick<SaveMeta, "id" | "status" | "round" | "updatedAt" | "outcome" | "config"> &
  Partial<Pick<SaveMeta, "guided" | "adjusted" | "summary" | "roomPlay" | "campaignId" | "campaignNodeId">>;

const FINISHED: ReadonlySet<string> = new Set(["won", "lost", "tie", "abandoned"]);

/** A seat summary's per-card and per-ally counters that only the stats and per-card insights read. */
const DROPPED_SEAT_FIELDS = [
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
const DROPPED_SUMMARY_FIELDS = ["encounterRevealed", "hurtBy"] as const;
/** A config seat's fields no progression reader reads (the deck list is the big one). */
const DROPPED_PLAYER_FIELDS = ["deck", "deckName", "identityPrinting"] as const;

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
    ...meta.config,
    players: meta.config.players.map((seat) => without(seat, DROPPED_PLAYER_FIELDS)),
    ...(meta.config.packs ? { packs: meta.config.packs.map(slimPack) } : {}),
  } as SaveMeta["config"];
  const summary = meta.summary
    ? (() => {
        const trimmed = without(meta.summary, DROPPED_SUMMARY_FIELDS) as Record<string, unknown>;
        if (Array.isArray(meta.summary.seats)) {
          trimmed.seats = meta.summary.seats.map((seat) => without(seat, DROPPED_SEAT_FIELDS));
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

/** The kept rows by game id; empty when storage is unreadable or the record is not the expected shape. */
export function readRetainedGames(): ReadonlyMap<string, RetainedGame> {
  try {
    const raw = globalThis.localStorage?.getItem(RETAINED_PROGRESS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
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

/**
 * Keeps what `metas` earned, before they are deleted. True when the record holds them (or none of them earns
 * anything); false when it could not be written (private mode, a full quota), and then nothing should be deleted. A
 * game already kept keeps its first row.
 */
export function retainProgressOf(metas: readonly SaveMeta[]): boolean {
  const have = readRetainedGames();
  const fresh = metas.flatMap((meta) => {
    if (have.has(meta.id)) return [];
    const row = retainedGameOf(meta);
    return row ? [row] : [];
  });
  if (fresh.length === 0) return true;
  try {
    const storage = globalThis.localStorage;
    if (!storage) return false;
    const next: Record<string, RetainedGame> = Object.fromEntries(have);
    for (const row of fresh) next[row.id] = row;
    storage.setItem(RETAINED_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  notifySaveDataChanged("progress");
  return true;
}

/**
 * The saves plus the kept rows of games no longer saved, for the progression readers. A game both saved and kept (a
 * removal whose delete then kept it, or a sync that brought it back) counts once, as its save.
 */
export function withRetainedGames<T extends { readonly id: string }>(
  saves: readonly T[],
  retained: ReadonlyMap<string, RetainedGame> = readRetainedGames(),
): (T | RetainedGame)[] {
  if (retained.size === 0) return [...saves];
  const saved = new Set(saves.map((save) => save.id));
  return [...saves, ...[...retained.values()].filter((row) => !saved.has(row.id))];
}
