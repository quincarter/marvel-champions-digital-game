/**
 * "Import a save file: replace the account's data" (issue #1159): this device, the account and every signed-in device end
 * with the file's games, campaigns, decks and progress. `SyncService.replaceSyncedSaves` owns the safety (a completed
 * sync first, a journal undone if the write is cut off, the difference pushed afterwards); this module says what the
 * records become.
 *
 * Replaced: every game, every store of the other saved databases, and what the player earned (`isProgressKey`, the
 * lessons of `mc-guide`, and `mc-unlocks` but for the switches beside its picks). Left as they are here: settings,
 * installed mods and their list, and every other entry. Online campaign copies never sync, so they follow
 * `add-save-data.ts`: a copy this device holds stays, the file's are stored up to the cap.
 */
import { isOnlineCopy, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  decideStoreCopy,
  MAX_ONLINE_COPIES,
  withoutCloudRun,
  type CampaignRecord,
} from "../engine/campaign-storage.js";
import { isNewerVersion } from "../engine/app-version.js";
import { isCampaignRows, stampedWrite, withoutLocalToken } from "../engine/campaign-token.js";
import { GUIDE_PREFS_VERSION } from "../guide/guide-prefs.js";
import { ACHIEVEMENTS_SEEN_KEY } from "../platform/achievements-seen.js";
import { isNativeShell } from "../platform/platform.js";
import { RANK_SEEN_KEY } from "../platform/rank-seen.js";
import { UNLOCK_SPLASH_SEEN_KEY } from "../platform/unlock-splash-seen.js";
import { WATCH_HISTORY_KEY } from "../platform/watch-history.js";
import { RETAINED_PROGRESS_PREFIX } from "../progression/retained-progress.js";
import { hashValue } from "../sync/sync-local.js";
import type { ReplaceSavesFailure, SyncService } from "../sync/sync-service.js";
import { LOG_CHUNK, type LogicalRecord } from "../sync/sync-types.js";
import { CLIENT_VERSION } from "../version.js";
import {
  jsonObject,
  keepChoices,
  meaningOf,
  rowsOf,
  strings,
  uniqueById,
  type Json,
  type Row,
} from "./add-save-data.js";
import { SAVED_DATABASES, type StoreSpec } from "./databases.js";
import { openGamePages } from "./open-tabs.js";
import { committed, open, settle } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import { SESSION_LOCK } from "./session-gate.js";

export type ReplaceSaveDataResult =
  | {
      readonly ok: true;
      readonly games: number;
      readonly campaigns: number;
      readonly decks: number;
      /** Online campaign copies left in the file: this device is at its cap (`MAX_ONLINE_COPIES`). */
      readonly copiesSkipped: number;
    }
  /**
   * `empty`: the file has no game, deck or campaign of the player's own. `newer`: it holds a game a newer version of the
   * app wrote, which this one cannot send to the account.
   */
  | { readonly ok: false; readonly reason: ReplaceSavesFailure | "empty" | "newer" };

export interface ReplaceSaveDataDeps {
  /**
   * The app's sync service. Its `onApplied` listeners are told once the replace is in, which is how the app reads the
   * saves again (`rereadSavedData`, wired in `startDeviceSync`): the caller does not.
   */
  readonly sync: () => Promise<Pick<SyncService, "replaceSyncedSaves">>;
  readonly indexedDB: IDBFactory;
  /** Whether another page of the game is open. */
  readonly otherPagesOpen: () => Promise<boolean>;
}

const CAMPAIGNS_DB = "mc-campaigns";
const DECK_FREEZE_PREFIX = "mc-deck-freeze-optin:";
const UNLOCKS_KEY = "mc-unlocks";
const GUIDE_KEY = "mc-guide";

/** What was earned and is taken from the file as it is (`mc-unlocks` and `mc-guide` are only partly, below). */
const PROGRESS_KEYS: ReadonlySet<string> = new Set([
  "mc-unlocked-everything",
  "mc-deck-feats",
  "mc-mod-installs",
  ACHIEVEMENTS_SEEN_KEY,
  RANK_SEEN_KEY,
  UNLOCK_SPLASH_SEEN_KEY,
  WATCH_HISTORY_KEY,
]);

const isProgressKey = (key: string): boolean =>
  PROGRESS_KEYS.has(key) || key.startsWith(RETAINED_PROGRESS_PREFIX) || key.startsWith(DECK_FREEZE_PREFIX);

/** `sync-local.ts`'s key part for a row id (`encodePart`). */
const keyPart = (part: unknown): string =>
  typeof part === "number" ? `#${part}` : String(part).replace(/%/g, "%25").replace(/\//g, "%2F").replace(/^#/, "%23");

const rowKey = (store: StoreSpec, row: Row): string =>
  (typeof store.keyPath === "string" ? [store.keyPath] : store.keyPath).map((path) => keyPart(row[path])).join("/");

type Records = Map<string, unknown>;

/** The file's games as sync reads a device's: meta (with the log's hash), baseline and log chunks. */
async function gameRecords(file: SaveFile, into: Records): Promise<number> {
  const games = uniqueById(rowsOf(file, "mc-saves", "games"));
  const baselines = new Map(rowsOf(file, "mc-saves", "baselines").map((row) => [row.gameId, row]));
  const logs = new Map<unknown, Row[]>();
  for (const row of rowsOf(file, "mc-saves", "commands")) {
    const log = logs.get(row.gameId) ?? [];
    log.push(row);
    logs.set(row.gameId, log);
  }
  for (const game of games) {
    const id = game.id as string;
    const chunks = new Map<number, unknown[]>();
    for (const row of (logs.get(id) ?? []).sort((a, b) => Number(a.seq) - Number(b.seq))) {
      const n = Math.floor(Number(row.seq) / LOG_CHUNK);
      const chunk = chunks.get(n) ?? [];
      chunk.push(row.command);
      chunks.set(n, chunk);
    }
    const hashes: [string, string][] = [];
    for (const [n, commands] of chunks) {
      const value = { commands };
      into.set(`game:${id}:log:${n}`, value);
      hashes.push([`game:${id}:log:${n}`, await hashValue(value)]);
    }
    const synced = game.status === "incompatible" ? { ...game, status: "active" } : game;
    into.set(`game:${id}:meta`, { ...synced, logHash: await hashValue(hashes) });
    const baseline = baselines.get(id);
    if (baseline) into.set(`game:${id}:baseline`, baseline);
  }
  return games.length;
}

/** The file's rows of every other saved store, its online campaign copies aside. */
function rowRecords(file: SaveFile, into: Records): { decks: number; campaigns: number } {
  let decks = 0;
  let campaigns = 0;
  for (const spec of SAVED_DATABASES) {
    if (spec.name === "mc-saves") continue;
    for (const store of spec.stores) {
      const isRuns = isCampaignRows(spec.name, store.name);
      for (const row of rowsOf(file, spec.name, store.name)) {
        if (isRuns && isOnlineCopy(row)) continue;
        const key = `db:${spec.name}:${store.name}:${rowKey(store, row)}`;
        if (!into.has(key)) {
          if (isRuns) campaigns++;
          else if (spec.name === "mc-decks") decks++;
        }
        into.set(key, isRuns ? withoutLocalToken(row) : row);
      }
    }
  }
  return { decks, campaigns };
}

/** This device's `mc-unlocks` with the file's picks and charges; null to remove it. */
function replacedUnlocks(mine: string | null, theirs: string | null): string | null {
  if (theirs !== null) return keepChoices(theirs, mine ?? "{}");
  if (mine === null) return null;
  const choices = jsonObject(keepChoices(JSON.stringify({ version: jsonObject(mine)?.version }), mine)) ?? {};
  return Object.keys(choices).some((key) => key !== "version") ? JSON.stringify(choices) : null;
}

/** This device's guide preferences with the file's lessons done; null to leave them (and there are none here). */
function replacedLessons(mine: string | null, theirs: string | null): string | null {
  const file = jsonObject(theirs);
  const done = strings((file?.tutorial as Json | undefined)?.lessonsDone);
  const aspects = strings(file?.aspectLessonsDone);
  if (mine === null && done.length + aspects.length === 0) return null;
  const own = jsonObject(mine) ?? { version: GUIDE_PREFS_VERSION };
  const tutorial = (jsonObject(JSON.stringify(own.tutorial ?? {})) ?? {}) as Json;
  const next = JSON.stringify({
    ...own,
    aspectLessonsDone: aspects,
    tutorial: { ...tutorial, lessonsDone: done },
  });
  return meaningOf(next) === meaningOf(mine) ? mine : next;
}

/** What changes on this device for it to hold the file's saves and progress (`file`'s being `target`). */
async function planOf(file: SaveFile, target: Records, current: readonly LogicalRecord[]) {
  const here = new Map(current.map((record) => [record.key, record]));
  const mine = (key: string): string | null => {
    const value = here.get(`ls:${key}`)?.value;
    return typeof value === "string" ? value : null;
  };
  const theirs = (key: string): string | null => file.localStorage[key] ?? null;
  const next: Records = new Map(target);
  for (const [key, value] of Object.entries(file.localStorage)) if (isProgressKey(key)) next.set(`ls:${key}`, value);
  const unlocks = replacedUnlocks(mine(UNLOCKS_KEY), theirs(UNLOCKS_KEY));
  if (unlocks !== null) next.set(`ls:${UNLOCKS_KEY}`, unlocks);
  const guide = replacedLessons(mine(GUIDE_KEY), theirs(GUIDE_KEY));
  if (guide !== null) next.set(`ls:${GUIDE_KEY}`, guide);

  const write: { key: string; value: unknown }[] = [];
  for (const [key, value] of next) {
    if (here.get(key)?.hash !== (await hashValue(value))) write.push({ key, value });
  }
  const inScope = (key: string): boolean => {
    if (!key.startsWith("ls:")) return true;
    const name = key.slice(3);
    return isProgressKey(name) || name === UNLOCKS_KEY;
  };
  const deleted = [...here.keys()].filter((key) => inScope(key) && !next.has(key));
  return { write, deleted };
}

/**
 * The online copies, which no snapshot holds: the file's are stored as an import stores them, and a copy standing where
 * the file has the player's own run gives way to it (sync's apply would keep the copy). Answers what went in.
 */
async function writeCopies(factory: IDBFactory, file: SaveFile): Promise<{ campaigns: number; skipped: number }> {
  const rows = uniqueById(rowsOf(file, CAMPAIGNS_DB, "campaigns"));
  const out = { campaigns: 0, skipped: 0 };
  if (rows.length === 0) return out;
  const spec = SAVED_DATABASES.find((one) => one.name === CAMPAIGNS_DB)!;
  const db = await open(factory, spec);
  try {
    const transaction = db.transaction("campaigns", "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore("campaigns");
    const held = new Map(((await settle(store.getAll())) as CampaignRecord[]).map((row) => [row.id as string, row]));
    const inFile = new Map(rows.map((row) => [row.id as string, row]));
    let copies = [...held.values()].filter(
      (row) => isOnlineCopy(row) && !(inFile.has(row.id as string) && !isOnlineCopy(inFile.get(row.id as string)!)),
    ).length;
    for (const row of rows) {
      const existing = held.get(row.id as string);
      const copy = existing && isOnlineCopy(existing) ? existing : undefined;
      if (!isOnlineCopy(row)) {
        if (copy) store.put(stampedWrite(row, copy));
        continue;
      }
      const verdict = decideStoreCopy(copy, row.online as OnlineCopyMark, copies, MAX_ONLINE_COPIES);
      if (verdict === "cap") out.skipped++;
      if (verdict !== "store") continue;
      if (!copy) copies++;
      store.put(stampedWrite(withoutCloudRun(row), copy ?? null));
      out.campaigns++;
    }
    await done;
    return out;
  } finally {
    db.close();
  }
}

/**
 * Other tabs and windows of the game: each holds saves in memory and writes them back. Every session holds
 * `SESSION_LOCK` (`session-gate.ts`); a tab of a version from before it is found by counting pages. The apps have one.
 */
async function otherPagesOpen(): Promise<boolean> {
  if (isNativeShell()) return false;
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  const state = await locks?.query();
  const sessions = state?.held?.filter((lock) => lock.name === SESSION_LOCK).length ?? 0;
  return sessions > 1 || ((await openGamePages()) ?? 1) > 1;
}

const browserDeps = (): ReplaceSaveDataDeps => ({
  sync: async () => (await import("../sync/sync-wiring.js")).syncService(),
  indexedDB: globalThis.indexedDB,
  otherPagesOpen,
});

/**
 * Replaces the signed-in account's saves, and this device's, with `file`'s. `file` must come from `parseSaveFile`, and
 * the player must have agreed: the games, campaigns and decks the file lacks are deleted on every device. A failure
 * changes nothing. Success means this device holds the file's; a push still pending goes with a later sync.
 */
export async function replaceSaveData(
  file: SaveFile,
  deps: ReplaceSaveDataDeps = browserDeps(),
): Promise<ReplaceSaveDataResult> {
  try {
    const target: Records = new Map();
    const games = await gameRecords(file, target);
    const { decks, campaigns } = rowRecords(file, target);
    // Kept progress alone (or settings, mods, unlocks, online copies) never empties an account of its saves.
    if (games + decks + campaigns === 0) return { ok: false, reason: "empty" };
    // This build never sends a game a newer one wrote, so the account would not get it.
    const newer = rowsOf(file, "mc-saves", "games").some((game) =>
      isNewerVersion((game.lastPlayedOn as { appVersion?: string } | undefined)?.appVersion, CLIENT_VERSION),
    );
    if (newer) return { ok: false, reason: "newer" };

    const sync = await deps.sync();
    const result = await sync.replaceSyncedSaves({
      otherPagesOpen: deps.otherPagesOpen,
      plan: (current) => planOf(file, target, current),
      finish: async () => {
        try {
          return await writeCopies(deps.indexedDB, file);
        } catch {
          // The replace stands; the file's copies can still be added from it.
          const copies = rowsOf(file, CAMPAIGNS_DB, "campaigns").filter((row) => isOnlineCopy(row)).length;
          return { campaigns: 0, skipped: copies };
        }
      },
    });
    if (!result.ok) return result;
    return {
      ok: true,
      games,
      decks,
      campaigns: campaigns + result.value.campaigns,
      copiesSkipped: result.value.skipped,
    };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/**
 * What a replace deletes of this device's saves, for the confirm: every game, deck and campaign here but the online
 * copies, which stay (`writeCopies`).
 */
export async function replaceWouldDelete(
  factory: IDBFactory = globalThis.indexedDB,
): Promise<{ games: number; campaigns: number; decks: number }> {
  const rowsIn = async (database: string, store: string): Promise<object[]> => {
    const db = await open(
      factory,
      SAVED_DATABASES.find((spec) => spec.name === database)!,
    );
    try {
      return await settle(db.transaction(store, "readonly").objectStore(store).getAll());
    } finally {
      db.close();
    }
  };
  return {
    games: (await rowsIn("mc-saves", "games")).length,
    campaigns: (await rowsIn(CAMPAIGNS_DB, "campaigns")).filter((row) => !isOnlineCopy(row)).length,
    decks: (await rowsIn("mc-decks", "decks")).length,
  };
}
