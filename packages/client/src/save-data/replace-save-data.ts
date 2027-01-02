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
import { GUIDE_PREFS_VERSION, parseGuidePrefs } from "../guide/guide-prefs.js";
import { ACHIEVEMENTS_SEEN_KEY } from "../platform/achievements-seen.js";
import { isNativeShell } from "../platform/platform.js";
import { DOSSIER_SEEN_KEY } from "../platform/dossier-seen.js";
import { STORY_PAGES_SEEN_KEY } from "../platform/story-pages-seen.js";
import { RANK_SEEN_KEY } from "../platform/rank-seen.js";
import { DECK_ASSIGNMENTS_KEY } from "../platform/deck-assignments.js";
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
import { countDeviceSaves } from "../sync/join-preview.js";
import { committed, open, settle } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import { SESSION_LOCK } from "./session-gate.js";

/**
 * `empty`: the file has no game, deck or campaign of the player's own. `newer`: it holds a game a newer version of the
 * app wrote, which this one cannot send to the account. The rest are `ReplaceSavesFailure`'s: nothing was changed, but
 * for `recovery-pending`, where the next start of the app restores the saves.
 */
export type ReplaceSaveDataFailure = ReplaceSavesFailure | "empty" | "newer";

export type ReplaceSaveDataResult =
  | {
      readonly ok: true;
      readonly games: number;
      readonly campaigns: number;
      readonly decks: number;
      /** Online campaign copies left in the file: this device is at its cap (`MAX_ONLINE_COPIES`). */
      readonly copiesSkipped: number;
      /** The account has it all too. False: this device is done, and a later sync sends the rest. */
      readonly uploaded: boolean;
    }
  | { readonly ok: false; readonly reason: ReplaceSaveDataFailure };

/** What a replace would delete, and the token that says the player was shown exactly this. */
export type ReplaceWouldDeleteResult =
  | {
      readonly ok: true;
      readonly games: number;
      readonly campaigns: number;
      readonly decks: number;
      readonly shown: string;
    }
  | { readonly ok: false; readonly reason: ReplaceSaveDataFailure };

export interface ReplaceSaveDataDeps {
  /**
   * The app's sync service. Its `onApplied` listeners are told once the replace is in, which is how the app reads the
   * saves again (`rereadSavedData`, wired in `startDeviceSync`): the caller does not.
   */
  readonly sync: () => Promise<Pick<SyncService, "previewSyncedReplace" | "replaceSyncedSaves">>;
  readonly indexedDB: IDBFactory;
  /** Whether another page of the game is open; null where nothing can tell. */
  readonly otherPagesOpen: () => Promise<boolean | null>;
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
  DOSSIER_SEEN_KEY,
  STORY_PAGES_SEEN_KEY,
  WATCH_HISTORY_KEY,
  // The history these point into is taken from the file, so its choices are too (#1827).
  DECK_ASSIGNMENTS_KEY,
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
  // Two rows of one command keep the last, as writing them to the store would (`add-save-data.ts`).
  const logs = new Map<unknown, Map<number, Row>>();
  for (const row of rowsOf(file, "mc-saves", "commands")) {
    const log = logs.get(row.gameId) ?? new Map<number, Row>();
    log.set(Number(row.seq), row);
    logs.set(row.gameId, log);
  }
  for (const game of games) {
    const id = game.id as string;
    const chunks = new Map<number, unknown[]>();
    for (const [seq, row] of [...(logs.get(id) ?? [])].sort(([a], [b]) => a - b)) {
      const n = Math.floor(seq / LOG_CHUNK);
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

/**
 * This device's `mc-unlocks` with the file's picks and charges; null to remove it. The Free picks choice stays, but its
 * switches come with the progress they stand for: the file's, or, when it has none, the next read of progress makes them
 * from what the file earned.
 */
function replacedUnlocks(stored: string | null, theirs: string | null): string | null {
  const own = jsonObject(stored);
  const file = jsonObject(theirs);
  const freePicksSwitches = file?.freePicks === true ? file.freePicksSwitches : undefined;
  const mine = own
    ? JSON.stringify({ ...own, freePicksSwitches: own.freePicks ? freePicksSwitches : undefined })
    : stored;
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
  const { finishedFirst, run } = parseGuidePrefs(theirs).tutorial;
  if (mine === null && done.length + aspects.length === 0 && !run) return null;
  const own = jsonObject(mine) ?? { version: GUIDE_PREFS_VERSION };
  const tutorial = (jsonObject(JSON.stringify(own.tutorial ?? {})) ?? {}) as Json;
  const next = JSON.stringify({
    ...own,
    aspectLessonsDone: aspects,
    // Said outright: this device's own record may be from either side of the change that `finishedFirst` marks.
    tutorial: { ...tutorial, lessonsDone: done, finishedFirst, run },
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
 * The file's online copies, which no snapshot holds and sync never carries, stored as an import stores them. The file's
 * own runs are written with the rest, inside the replace's journal. Answers what went in.
 */
async function writeCopies(factory: IDBFactory, file: SaveFile): Promise<{ campaigns: number; skipped: number }> {
  const rows = uniqueById(rowsOf(file, CAMPAIGNS_DB, "campaigns")).filter((row) => isOnlineCopy(row));
  const out = { campaigns: 0, skipped: 0 };
  if (rows.length === 0) return out;
  const spec = SAVED_DATABASES.find((one) => one.name === CAMPAIGNS_DB)!;
  const db = await open(factory, spec);
  try {
    const transaction = db.transaction("campaigns", "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore("campaigns");
    const held = new Map(((await settle(store.getAll())) as CampaignRecord[]).map((row) => [row.id as string, row]));
    let copies = [...held.values()].filter((row) => isOnlineCopy(row)).length;
    for (const row of rows) {
      const existing = held.get(row.id as string);
      const verdict = decideStoreCopy(existing, row.online as OnlineCopyMark, copies, MAX_ONLINE_COPIES);
      if (verdict === "cap") out.skipped++;
      if (verdict !== "store") continue;
      if (!existing) copies++;
      store.put(stampedWrite(withoutCloudRun(row), existing ?? null));
      out.campaigns++;
    }
    await done;
    return out;
  } finally {
    db.close();
  }
}

/** The browser's parts of `otherPagesOpen`, injectable for tests. */
export interface PageCount {
  readonly native: boolean;
  readonly locks: Pick<LockManager, "query"> | undefined;
  readonly pages: () => Promise<number | null>;
}

/**
 * Other tabs and windows of the game: each holds saves in memory and writes them back. Every session holds
 * `SESSION_LOCK` (`session-gate.ts`); a tab of a version from before it is found by counting pages. The apps have one.
 * Null where either cannot be asked: the caller refuses, as an import does (`session-gate.ts`).
 */
export async function otherPagesOpen(
  env: PageCount = {
    native: isNativeShell(),
    locks: (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks,
    pages: () => openGamePages(),
  },
): Promise<boolean | null> {
  if (env.native) return false;
  if (!env.locks) return null;
  const state = await env.locks.query();
  if ((state.held?.filter((lock) => lock.name === SESSION_LOCK).length ?? 0) > 1) return true;
  const pages = await env.pages();
  return pages === null ? null : pages > 1;
}

const browserDeps = (): ReplaceSaveDataDeps => ({
  sync: async () => (await import("../sync/sync-wiring.js")).syncService(),
  indexedDB: globalThis.indexedDB,
  otherPagesOpen: () => otherPagesOpen(),
});

/** The file as records, or why it can't stand in for the account's saves. */
async function read(file: SaveFile) {
  const target: Records = new Map();
  const games = await gameRecords(file, target);
  const { decks, campaigns } = rowRecords(file, target);
  // Kept progress alone (or settings, mods, unlocks, online copies) never empties an account of its saves.
  if (games + decks + campaigns === 0) return { ok: false, reason: "empty" } as const;
  // This build never sends a game a newer one wrote, so the account would not get it.
  const newer = rowsOf(file, "mc-saves", "games").some((game) =>
    isNewerVersion((game.lastPlayedOn as { appVersion?: string } | undefined)?.appVersion, CLIENT_VERSION),
  );
  if (newer) return { ok: false, reason: "newer" } as const;
  return { ok: true, target, games, decks, campaigns } as const;
}

function workOf(file: SaveFile, target: Records, deps: ReplaceSaveDataDeps) {
  return {
    otherPagesOpen: deps.otherPagesOpen,
    plan: (current: readonly LogicalRecord[]) => planOf(file, target, current),
    finish: async () => {
      try {
        return await writeCopies(deps.indexedDB, file);
      } catch {
        // The replace stands; the file's copies can still be added from it.
        const copies = rowsOf(file, CAMPAIGNS_DB, "campaigns").filter((row) => isOnlineCopy(row)).length;
        return { campaigns: 0, skipped: copies };
      }
    },
  };
}

/**
 * Syncs, then counts what a replace with `file` would delete: this device's games, decks and campaigns, which are the
 * account's after the sync, online copies aside (they stay). Ask the player with these, and pass `shown` back to
 * `replaceSaveData`. Changes no save.
 */
export async function replaceWouldDelete(
  file: SaveFile,
  deps: ReplaceSaveDataDeps = browserDeps(),
): Promise<ReplaceWouldDeleteResult> {
  try {
    const parsed = await read(file);
    if (!parsed.ok) return parsed;
    const sync = await deps.sync();
    const preview = await sync.previewSyncedReplace(workOf(file, parsed.target, deps));
    if (!preview.ok) return preview;
    const { games, campaigns, decks } = countDeviceSaves(preview.records);
    return { ok: true, games, campaigns: campaigns + preview.heldRuns, decks, shown: preview.shown };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/**
 * Replaces the signed-in account's saves, and this device's, with `file`'s. `file` must come from `parseSaveFile`, and
 * the player must have agreed to what `replaceWouldDelete` said (`shown`): the games, campaigns and decks the file
 * lacks are deleted on every device.
 */
export async function replaceSaveData(
  file: SaveFile,
  shown?: string,
  deps: ReplaceSaveDataDeps = browserDeps(),
): Promise<ReplaceSaveDataResult> {
  try {
    const parsed = await read(file);
    if (!parsed.ok) return parsed;
    const sync = await deps.sync();
    const result = await sync.replaceSyncedSaves(workOf(file, parsed.target, deps), shown);
    if (!result.ok) return result;
    return {
      ok: true,
      games: parsed.games,
      decks: parsed.decks,
      campaigns: parsed.campaigns + result.value.campaigns,
      copiesSkipped: result.value.skipped,
      uploaded: result.uploaded,
    };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
