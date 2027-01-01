/**
 * Adding a save file to what is here (issue #1159, "Import into this account"): the file's games, campaigns and decks that
 * this device lacks go in beside its own, and nothing here is replaced or removed. Sync then sends them on as it does any
 * new save. An import that replaces is `importSaveData`; settings and installed mods are the player's choices on their
 * synced devices, and stay as they are.
 *
 * Each database is written in one transaction that reads what is there first, so a save made meanwhile is never written
 * over, and one that fails half way can be run again: what is in by then is skipped. The caller keeps sync out of the way
 * (`SyncService.whileSyncPaused`) and has the page read the saves again after.
 */
import { isOnlineCopy, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  decideStoreCopy,
  MAX_ONLINE_COPIES,
  withoutCloudRun,
  type CampaignRecord,
} from "../engine/campaign-storage.js";
import { stampedWrite } from "../engine/campaign-token.js";
import { GUIDE_PREFS_VERSION, parseGuidePrefs, type TutorialRun } from "../guide/guide-prefs.js";
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { ACHIEVEMENTS_SEEN_KEY } from "../platform/achievements-seen.js";
import { mergerFor } from "../sync/sync-merge.js";
import { SAVED_DATABASES } from "./databases.js";
import { browserSaveDataDeps, committed, open, settle, type KeyValueStorage, type SaveDataDeps } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

export type Row = Readonly<Record<string, unknown>>;

export const rowsOf = (file: SaveFile, database: string, store: string): readonly Row[] =>
  (file.databases[database]?.stores[store] ?? []) as readonly Row[];

const specOf = (name: string) => SAVED_DATABASES.find((spec) => spec.name === name)!;

/** An id the file holds twice counts once (the first). */
export const uniqueById = (rows: readonly Row[]): readonly Row[] => [
  ...new Map([...rows].reverse().map((row) => [row.id, row])).values(),
];

/** Which of the file's saves to add; everything by default. */
export interface AddChoice {
  /** The ids of the games to add, or null for all of them. */
  readonly games: ReadonlySet<string> | null;
  /** The decks, campaigns, and what games removed from history earned, unlocks included. */
  readonly rest: boolean;
}

export const ADD_ALL: AddChoice = { games: null, rest: true };

/** How many went in, and how many were here already. */
export interface AddOutcome {
  readonly added: { readonly games: number; readonly campaigns: number; readonly decks: number };
  readonly present: number;
  /** Online campaign copies left in the file: this device is at its cap (`MAX_ONLINE_COPIES`). */
  readonly copiesSkipped: number;
  /** Whether unlocks or other progress changed here. */
  readonly progress: boolean;
}

/** The file's games, newest first, and which of them are here already: what the player picks from. */
export async function gamesToAdd(
  file: SaveFile,
  factory: IDBFactory = browserSaveDataDeps().indexedDB,
): Promise<readonly { readonly game: Row; readonly here: boolean }[]> {
  const db = await open(factory, specOf("mc-saves"));
  try {
    const here = new Set(await settle(db.transaction("games", "readonly").objectStore("games").getAllKeys()));
    return [...rowsOf(file, "mc-saves", "games")]
      .sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0))
      .map((game) => ({ game, here: here.has(game.id as string) }));
  } finally {
    db.close();
  }
}

/** How many games, campaigns and decks are on this device: what the file's counts are shown beside. */
export async function savesHere(
  factory: IDBFactory = browserSaveDataDeps().indexedDB,
): Promise<{ games: number; campaigns: number; decks: number }> {
  const countOf = async (database: string, name: string): Promise<number> => {
    const db = await open(factory, specOf(database));
    try {
      return await settle(db.transaction(name, "readonly").objectStore(name).count());
    } finally {
      db.close();
    }
  };
  return {
    games: await countOf("mc-saves", "games"),
    campaigns: await countOf("mc-campaigns", "campaigns"),
    decks: await countOf("mc-decks", "decks"),
  };
}

async function addGames(
  factory: IDBFactory,
  file: SaveFile,
  only: ReadonlySet<string> | null,
): Promise<{ added: number; present: number }> {
  const wanted = uniqueById(rowsOf(file, "mc-saves", "games")).filter(
    (game) => only === null || only.has(game.id as string),
  );
  if (wanted.length === 0) return { added: 0, present: 0 };
  const db = await open(factory, specOf("mc-saves"));
  try {
    const transaction = db.transaction(["games", "baselines", "commands"], "readwrite");
    const done = committed(transaction);
    const games = transaction.objectStore("games");
    const baselines = transaction.objectStore("baselines");
    const commands = transaction.objectStore("commands");
    const here = new Set(await settle(games.getAllKeys()));
    const fresh = new Set(wanted.map((game) => game.id as string).filter((id) => !here.has(id)));
    for (const game of wanted) if (fresh.has(game.id as string)) games.put(game);
    for (const row of rowsOf(file, "mc-saves", "baselines")) if (fresh.has(row.gameId as string)) baselines.put(row);
    for (const row of rowsOf(file, "mc-saves", "commands")) if (fresh.has(row.gameId as string)) commands.put(row);
    await done;
    return { added: fresh.size, present: wanted.length - fresh.size };
  } finally {
    db.close();
  }
}

async function addDecks(factory: IDBFactory, file: SaveFile): Promise<{ added: number; present: number }> {
  const wanted = uniqueById(rowsOf(file, "mc-decks", "decks"));
  if (wanted.length === 0) return { added: 0, present: 0 };
  const db = await open(factory, specOf("mc-decks"));
  try {
    const transaction = db.transaction("decks", "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore("decks");
    const here = new Set(await settle(store.getAllKeys()));
    const fresh = wanted.filter((deck) => !here.has(deck.id as string));
    for (const deck of fresh) store.put(deck);
    await done;
    return { added: fresh.length, present: wanted.length - fresh.length };
  } finally {
    db.close();
  }
}

/** Another player's online campaign copy counts against the cap on those (docs/online-campaigns.md 6.2). */
async function addCampaigns(
  factory: IDBFactory,
  file: SaveFile,
): Promise<{ added: number; present: number; skipped: number }> {
  const wanted = rowsOf(file, "mc-campaigns", "campaigns");
  if (wanted.length === 0) return { added: 0, present: 0, skipped: 0 };
  const db = await open(factory, specOf("mc-campaigns"));
  try {
    const transaction = db.transaction("campaigns", "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore("campaigns");
    const held = (await settle(store.getAll())) as CampaignRecord[];
    const here = new Set(held.map((row) => row.id));
    let copies = held.filter((row) => isOnlineCopy(row)).length;
    let added = 0;
    let present = 0;
    let skipped = 0;
    for (const row of wanted) {
      if (here.has(row.id as string)) {
        present++;
        continue;
      }
      if (isOnlineCopy(row)) {
        const mark = row.online as OnlineCopyMark;
        if (decideStoreCopy(undefined, mark, copies, MAX_ONLINE_COPIES) !== "store") {
          skipped++;
          continue;
        }
        copies++;
      }
      here.add(row.id as string);
      // A "held" flag in the file was the other device's state.
      store.put(stampedWrite(withoutCloudRun(row), null));
      added++;
    }
    await done;
    return { added, present, skipped };
  } finally {
    db.close();
  }
}

export type Json = Record<string, unknown>;

export function jsonObject(text: string | null): Json | null {
  try {
    const value: unknown = text === null ? null : JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : null;
  } catch {
    return null;
  }
}

export const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];

function stringList(text: string | null): string[] | null {
  try {
    const value: unknown = text === null ? null : JSON.parse(text);
    return Array.isArray(value) ? strings(value) : null;
  } catch {
    return null;
  }
}

/** What a stored value says, whatever its order: empty lists and the format's version say nothing. */
export function meaningOf(text: string | null): string {
  const normal = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map((one) => JSON.stringify(normal(one))).sort();
    if (typeof value !== "object" || value === null) return value;
    return Object.entries(value)
      .filter(([key, one]) => key !== "version" && one !== false && !(Array.isArray(one) && one.length === 0))
      .sort(([x], [y]) => (x < y ? -1 : 1))
      .map(([key, one]) => [key, normal(one)]);
  };
  try {
    return text === null ? "" : JSON.stringify(normal(JSON.parse(text)));
  } catch {
    return text ?? "";
  }
}

/** The player's choices in `mc-unlocks`, as opposed to what was earned: an old file never changes them. */
const UNLOCK_CHOICES = ["unlockAll", "officialPrintAndPlay", "freePicks", "freePicksAt", "freePicksSwitches"] as const;

export function keepChoices(merged: string, mine: string): string {
  const out = jsonObject(merged);
  const own = jsonObject(mine);
  if (!out || !own) return merged;
  for (const key of UNLOCK_CHOICES) {
    if (key in own) out[key] = own[key];
    else delete out[key];
  }
  return JSON.stringify(out);
}

/** A file's `mc-unlocks` without its Free picks: joined, what it has switched off would close what is open here (#1833). */
function withoutFreePicks(theirs: string): string {
  const out = jsonObject(theirs);
  if (!out) return theirs;
  const { freePicks: _on, freePicksAt: _at, freePicksSwitches: _switches, ...rest } = out;
  return JSON.stringify(rest);
}

/** A deck feat done on either side is done. */
function addDeckFeats(mine: string | null, theirs: string): string | null {
  const file = jsonObject(theirs);
  if (!file) return null;
  const own = jsonObject(mine) ?? {};
  const out: Json = { ...own };
  for (const [feat, done] of Object.entries(file)) if (done === true) out[feat] = true;
  return JSON.stringify(out);
}

/** The tutorial game to resume: this device's own, unless its guidance is over and the file's is another one. */
function joinedRun(mine: string | null, theirs: string): TutorialRun | null {
  const own = parseGuidePrefs(mine).tutorial.run;
  const file = parseGuidePrefs(theirs).tutorial.run;
  return own && file && own.over && own.gameId !== file.gameId ? file : (own ?? file);
}

/** Only the lessons and Try-its done, and the tutorial left partway: the guide's other preferences stay as they are. */
function addLessons(mine: string | null, theirs: string): string | null {
  const file = jsonObject(theirs);
  const done = strings((file?.tutorial as Json | undefined)?.lessonsDone);
  const aspects = strings(file?.aspectLessonsDone);
  const run = joinedRun(mine, theirs);
  if (done.length + aspects.length === 0 && !run) return null;
  const own = jsonObject(mine) ?? { version: GUIDE_PREFS_VERSION };
  const tutorial = (jsonObject(JSON.stringify(own.tutorial ?? {})) ?? {}) as Json;
  const union = (here: unknown, more: readonly string[]) => [...new Set([...strings(here), ...more])];
  return JSON.stringify({
    ...own,
    ...(aspects.length ? { aspectLessonsDone: union(own.aspectLessonsDone, aspects) } : {}),
    ...(done.length || run
      ? {
          tutorial: {
            ...tutorial,
            lessonsDone: union(tutorial.lessonsDone, done),
            // Said outright: lessons added to a version 1 record are not the first tutorial's.
            finishedFirst: [mine, theirs].some((prefs) => parseGuidePrefs(prefs).tutorial.finishedFirst),
            ...(run ? { run } : {}),
          },
        }
      : {}),
  });
}

/** What `key` becomes here, or null to leave it alone. */
function joined(key: string, mine: string | null, theirs: string): string | null {
  if (key === "mc-deck-feats") return addDeckFeats(mine, theirs);
  if (key === "mc-guide") return addLessons(mine, theirs);
  if (key === "mc-unlocked-everything") return theirs === "1" ? "1" : null;
  if (key === SEAT_BEACON_KEY) return null;
  const merge = mergerFor(`ls:${key}`);
  if (!merge) return null;
  if (key === "mc-unlocks") {
    const file = withoutFreePicks(theirs);
    return mine === null ? file : keepChoices(merge(mine, file), mine);
  }
  if (mine === null) return theirs;
  return merge(mine, theirs);
}

/**
 * What the player earned, joined as sync joins it (`sync-merge.ts`): unlocks (never the switches beside them), progress
 * kept from removed games, mods had, unlock splashes seen, and what achievements read (deck feats, lessons done, "Unlock
 * everything" having been on). Not the online seat, which sync merges too: a file's is long over. True when progress
 * changed here.
 */
function addProgress(file: SaveFile, storage: KeyValueStorage): boolean {
  let changed = false;
  for (const [key, value] of Object.entries(file.localStorage)) {
    if (key === ACHIEVEMENTS_SEEN_KEY) continue;
    const mine = storage.getItem(key);
    const next = joined(key, mine, value);
    if (next === null || meaningOf(next) === meaningOf(mine)) continue;
    storage.setItem(key, next);
    changed = true;
  }
  addAchievementsSeen(file, storage);
  return changed;
}

/**
 * Old achievements must not pop up in a burst. With no list here yet, the next check records everything silently, so
 * none is made.
 */
function addAchievementsSeen(file: SaveFile, storage: KeyValueStorage): void {
  const mine = stringList(storage.getItem(ACHIEVEMENTS_SEEN_KEY));
  const theirs = stringList(file.localStorage[ACHIEVEMENTS_SEEN_KEY] ?? null);
  if (!mine || !theirs) return;
  const next = [...new Set([...mine, ...theirs])].sort();
  if (next.length > new Set(mine).size) storage.setItem(ACHIEVEMENTS_SEEN_KEY, JSON.stringify(next));
}

/** Adds `file`'s saves (or those of `choice`) to this device. `file` must come from `parseSaveFile`. */
export async function addSaveData(
  file: SaveFile,
  choice: AddChoice = ADD_ALL,
  deps: Pick<SaveDataDeps, "indexedDB" | "localStorage"> = browserSaveDataDeps(),
): Promise<AddOutcome> {
  const none = { added: 0, present: 0, skipped: 0 };
  // Campaigns and decks first: a game that points at one finds it there.
  const campaigns = choice.rest ? await addCampaigns(deps.indexedDB, file) : none;
  const decks = choice.rest ? await addDecks(deps.indexedDB, file) : none;
  const games = await addGames(deps.indexedDB, file, choice.games);
  const progress = choice.rest && deps.localStorage ? addProgress(file, deps.localStorage) : false;
  return {
    added: { games: games.added, campaigns: campaigns.added, decks: decks.added },
    present: games.present + campaigns.present + decks.present,
    copiesSkipped: campaigns.skipped,
    progress,
  };
}
