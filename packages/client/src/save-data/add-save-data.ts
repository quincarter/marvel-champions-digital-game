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
import { decideStoreCopy, MAX_ONLINE_COPIES, type CampaignRecord } from "../engine/campaign-storage.js";
import { stampedWrite } from "../engine/campaign-token.js";
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { mergerFor } from "../sync/sync-merge.js";
import { SAVED_DATABASES } from "./databases.js";
import { browserSaveDataDeps, committed, open, settle, type KeyValueStorage, type SaveDataDeps } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

type Row = Readonly<Record<string, unknown>>;

const rowsOf = (file: SaveFile, database: string, store: string): readonly Row[] =>
  (file.databases[database]?.stores[store] ?? []) as readonly Row[];

const specOf = (name: string) => SAVED_DATABASES.find((spec) => spec.name === name)!;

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
  const wanted = rowsOf(file, "mc-saves", "games").filter((game) => only === null || only.has(game.id as string));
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
  const wanted = rowsOf(file, "mc-decks", "decks");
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
async function addCampaigns(factory: IDBFactory, file: SaveFile): Promise<{ added: number; present: number }> {
  const wanted = rowsOf(file, "mc-campaigns", "campaigns");
  if (wanted.length === 0) return { added: 0, present: 0 };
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
    for (const row of wanted) {
      if (here.has(row.id as string)) {
        present++;
        continue;
      }
      if (isOnlineCopy(row)) {
        const mark = row.online as OnlineCopyMark;
        if (decideStoreCopy(undefined, mark, copies, MAX_ONLINE_COPIES) !== "store") continue;
        copies++;
      }
      store.put(stampedWrite(row, null));
      added++;
    }
    await done;
    return { added, present };
  } finally {
    db.close();
  }
}

/**
 * What the player earned, joined as sync joins it (`sync-merge.ts`): unlocks, progress kept from removed games, mods had,
 * unlock splashes seen. Not the online seat, which sync merges too: a file's is long over. Deck feats have no merger, so
 * the file's come in only where this device has none.
 */
function addProgress(file: SaveFile, storage: KeyValueStorage): void {
  for (const [key, value] of Object.entries(file.localStorage)) {
    const mine = storage.getItem(key);
    if (key === "mc-deck-feats" && mine === null) storage.setItem(key, value);
    const merge = key === SEAT_BEACON_KEY ? undefined : mergerFor(`ls:${key}`);
    if (!merge) continue;
    const next = mine === null ? value : merge(mine, value);
    if (next !== mine) storage.setItem(key, next);
  }
}

/** Adds `file`'s saves (or those of `choice`) to this device. `file` must come from `parseSaveFile`. */
export async function addSaveData(
  file: SaveFile,
  choice: AddChoice = ADD_ALL,
  deps: Pick<SaveDataDeps, "indexedDB" | "localStorage"> = browserSaveDataDeps(),
): Promise<AddOutcome> {
  const none = { added: 0, present: 0 };
  // Campaigns and decks first: a game that points at one finds it there.
  const campaigns = choice.rest ? await addCampaigns(deps.indexedDB, file) : none;
  const decks = choice.rest ? await addDecks(deps.indexedDB, file) : none;
  const games = await addGames(deps.indexedDB, file, choice.games);
  if (choice.rest && deps.localStorage) addProgress(file, deps.localStorage);
  return {
    added: { games: games.added, campaigns: campaigns.added, decks: decks.added },
    present: games.present + campaigns.present + decks.present,
  };
}
