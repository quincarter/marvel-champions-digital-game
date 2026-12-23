/**
 * Export and import of everything the client keeps on this device, as one `SaveFile` (`save-file.ts`).
 *
 * Export reads each database in `SAVED_DATABASES` store by store, plus the `mc-*` `localStorage` entries but for those
 * of this machine alone (`device-keys.ts`). Import
 * replaces all of it: every known store is cleared and refilled from the file in one transaction per database, and
 * every `mc-*` entry is removed before the file's are written, so nothing from before the import lingers beside it.
 * Callers validate with `parseSaveFile` first and reload the page after, since the storage classes and the
 * progression/guide caches hold what they read at startup.
 *
 * The file also names the platform it was written on and the installed mods (issue #1424 §2). An import keeps this
 * device's own values for what only means something on some platforms (`platform-settings.ts`), and reports the listed
 * mods this device lacks so the page can offer to reinstall them (`mod-reinstall.ts`); it never installs or removes one.
 *
 * The factory and storage are injectable so the tests run on `fake-indexeddb` and a plain map.
 */
import { isOnlineCopy } from "../campaign/campaign-stamp.js";
import type { OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  MAX_ONLINE_COPIES,
  decideStoreCopy,
  markCarryingCloudRun,
  recheckCloudRun,
  type CampaignRecord,
} from "../engine/campaign-storage.js";
import { isCampaignRows, stampedWrite, withoutLocalToken } from "../engine/campaign-token.js";
import { detectPlatform } from "../platform/platform.js";
import { currentPlayPlatform, type PlayPlatform } from "../platform/play-platform.js";
import { IdbSyncStateStore } from "../sync/sync-state.js";
import { CLIENT_VERSION } from "../version.js";
import { SAVED_DATABASES, SAVED_LOCAL_STORAGE_PREFIX, type DatabaseSpec } from "./databases.js";
import { isClearedByImport, isDeviceLocalKey, isMachineOnlyKey } from "./device-keys.js";
import { mergeSettingsForPlatform } from "./platform-settings.js";
import { SAVE_FILE_FORMAT, SAVE_FILE_VERSION, type SavedDatabase, type SaveFile } from "./save-file.js";
import { readSavedPacks } from "./saved-packs.js";

/** `settings-store.ts`'s `SETTINGS_KEY`, named here so the save-data code does not load the settings code. */
const SETTINGS_KEY = "mc-settings";

/** The slice of `Storage` this needs; `localStorage` satisfies it. */
export type KeyValueStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

export interface SaveDataDeps {
  readonly indexedDB: IDBFactory;
  /** `null` where `localStorage` is missing or throws (private mode, some webviews): only the databases travel. */
  readonly localStorage: KeyValueStorage | null;
  readonly now?: () => number;
  /**
   * This device's platform: an export records it, an import keeps this device's values for what another platform's
   * file has no say in. Absent or null when unknown.
   */
  readonly platform?: PlayPlatform | null;
}

function browserLocalStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function browserSaveDataDeps(): SaveDataDeps {
  return {
    indexedDB: globalThis.indexedDB,
    localStorage: browserLocalStorage(),
    platform: currentPlayPlatform(detectPlatform()),
  };
}

export function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

export function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    // A failed request bubbles here before the transaction has an error of its own (a full storage, say).
    transaction.onerror = (event) =>
      reject(
        transaction.error ?? (event.target as IDBRequest | null)?.error ?? new Error("IndexedDB transaction failed"),
      );
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
  });
}

/** Opens `spec` at its own version, creating any store that isn't there yet, the way its storage class would. */
export function open(factory: IDBFactory, spec: DatabaseSpec): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(spec.name, spec.version);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of spec.stores) {
        if (!db.objectStoreNames.contains(store.name)) {
          db.createObjectStore(store.name, { keyPath: store.keyPath as string | string[] });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(`could not open ${spec.name}`));
  });
}

async function readDatabase(factory: IDBFactory, spec: DatabaseSpec): Promise<SavedDatabase> {
  const db = await open(factory, spec);
  try {
    const names = spec.stores.map((store) => store.name);
    const transaction = db.transaction(names, "readonly");
    const done = committed(transaction);
    const records = await Promise.all(names.map((name) => settle(transaction.objectStore(name).getAll())));
    await done;
    // A campaign row's write token is local to this device: an export carries none.
    const carried = names.map((name, i) =>
      isCampaignRows(spec.name, name) ? records[i]!.map((row) => withoutLocalToken(row as object)) : records[i]!,
    );
    return { version: spec.version, stores: Object.fromEntries(names.map((name, i) => [name, carried[i]!])) };
  } finally {
    db.close();
  }
}

/** What an import did with the online copies (docs/online-campaigns.md 6.2), which `storeCopy`'s rules decide. */
export interface ImportOutcome {
  /** File copies the device kept its own row over: a newer or diverged copy, or an own run. */
  readonly copiesKept: number;
  /** File copies left out because the device already holds `MAX_ONLINE_COPIES` of them. */
  readonly copiesSkipped: number;
}

async function writeDatabase(
  factory: IDBFactory,
  spec: DatabaseSpec,
  saved: SavedDatabase | undefined,
): Promise<ImportOutcome> {
  const outcome = { copiesKept: 0, copiesSkipped: 0 };
  const db = await open(factory, spec);
  try {
    const names = spec.stores.map((store) => store.name);
    const transaction = db.transaction(names, "readwrite");
    const done = committed(transaction);
    for (const name of names) {
      const store = transaction.objectStore(name);
      if (isCampaignRows(spec.name, name)) {
        // Imported campaign rows replace the old ones through the same write path: each takes the next revision over the row it
        // replaces and a fresh write id, so a compensation holding a token from before the import conflicts.
        const read = store.getAll() as IDBRequest<{ id: string }[]>;
        read.onsuccess = () => {
          const previous = new Map(read.result.map((row) => [row.id, row as object]));
          const incoming = new Map(((saved?.stores[name] ?? []) as { id: string }[]).map((row) => [row.id, row]));
          store.clear();
          // An online copy is the player's own file too, so a backup carries it, but an import goes by `storeCopy`'s rules
          // (docs/online-campaigns.md 6.2): a copy never replaces an own run or a newer or diverged copy, and a copy this
          // device holds that the file lacks stays (an import is never what loses one).
          // Copies the device ends with: the ones the file lacks stay, and each file row that is a copy adds one, up to the cap.
          // A held copy that stays a copy (the file lacks it, or has a copy of it) is counted here and not again in the loop, so the
          // count never depends on the order of the file's rows.
          let copies = 0;
          for (const [id, held] of previous) {
            if (isOnlineCopy(held) && (!incoming.has(id) || isOnlineCopy(incoming.get(id)))) copies++;
          }
          for (const [id, row] of incoming) {
            const held = previous.get(id) as CampaignRecord | undefined;
            // Unlike sync (which replaces a held copy with an own run only when the run is equal or ahead), an import is the
            // player's own file: it puts the file's own run in a copy's place unconditionally, so that copy is not counted.
            if (isOnlineCopy(row)) {
              const verdict = decideStoreCopy(
                held,
                (row as CampaignRecord).online as OnlineCopyMark,
                copies,
                MAX_ONLINE_COPIES,
              );
              if (verdict === "cap") {
                outcome.copiesSkipped++;
                continue;
              }
              if (verdict !== "store" && verdict !== "equal") {
                outcome.copiesKept++;
                if (held) store.put(recheckCloudRun(held));
                continue;
              }
              // A new row (no held copy) is the only one that adds to the count; a replaced copy was counted already.
              if (!isOnlineCopy(held)) copies++;
            }
            // Sync state is forgotten by an import, so the next sync looks at a flagged copy afresh: its flag becomes `recheck`
            // (a promotion stays refused until that sync has seen the cloud's run), and a file copy that replaces it takes the same.
            const incomingCopy = isOnlineCopy(row) ? (row as CampaignRecord) : null;
            const next = incomingCopy
              ? { ...incomingCopy, online: markCarryingCloudRun(incomingCopy.online as OnlineCopyMark, held) }
              : row;
            store.put(stampedWrite(next as object, held));
          }
          for (const [id, held] of previous)
            if (!incoming.has(id) && isOnlineCopy(held)) store.put(recheckCloudRun(held));
        };
        continue;
      }
      store.clear();
      for (const record of saved?.stores[name] ?? []) store.put(record);
    }
    await done;
    return outcome;
  } finally {
    db.close();
  }
}

export function savedKeys(storage: KeyValueStorage): string[] {
  const keys: string[] = [];
  const { length } = storage;
  for (let i = 0; i < length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(SAVED_LOCAL_STORAGE_PREFIX)) keys.push(key);
  }
  return keys;
}

export async function exportSaveData(deps: SaveDataDeps = browserSaveDataDeps()): Promise<SaveFile> {
  const databases: Record<string, SavedDatabase> = {};
  for (const spec of SAVED_DATABASES) databases[spec.name] = await readDatabase(deps.indexedDB, spec);
  const localStorage: Record<string, string> = {};
  if (deps.localStorage) {
    for (const key of savedKeys(deps.localStorage).sort()) {
      if (isMachineOnlyKey(key) || isClearedByImport(key)) continue;
      const value = deps.localStorage.getItem(key);
      if (value !== null) localStorage[key] = value;
    }
  }
  // Left out where it could not be read: the file says nothing of mods, and the player is told (`exportStatusOf`).
  const packs = await readSavedPacks(deps.indexedDB);
  return {
    format: SAVE_FILE_FORMAT,
    version: SAVE_FILE_VERSION,
    exportedAt: (deps.now ?? Date.now)(),
    appVersion: CLIENT_VERSION,
    databases,
    localStorage,
    platform: deps.platform ?? null,
    ...(packs ? { packs } : {}),
  };
}

/**
 * Replaces everything on this device with `file`'s contents. `file` must come from `parseSaveFile`.
 *
 * Device sync's memory of what it last saw is forgotten first: otherwise everything the file lacks would look deleted
 * here and sync would delete it on every linked device. With it gone the next run is a first join, where absence is
 * not a delete and games that differ are asked about.
 *
 * `localStorage` is replaced except for what is this device's own (`device-keys.ts`): this machine's entries whatever the
 * file says, for an older one may hold another PC's; and from a file another platform wrote (or one that does not say),
 * the device-local entries stay as they are and the `mc-settings` fields only some platforms read keep this device's
 * values (`platform-settings.ts`). Installed mods are never touched: the result lists the file's that
 * this device lacks.
 */
export async function importSaveData(
  file: SaveFile,
  deps: SaveDataDeps = browserSaveDataDeps(),
): Promise<ImportOutcome> {
  await new IdbSyncStateStore(deps.indexedDB).clear();
  const total = { copiesKept: 0, copiesSkipped: 0 };
  for (const spec of SAVED_DATABASES) {
    const done = await writeDatabase(deps.indexedDB, spec, file.databases[spec.name]);
    total.copiesKept += done.copiesKept;
    total.copiesSkipped += done.copiesSkipped;
  }
  const storage = deps.localStorage;
  if (storage) {
    const here = deps.platform ?? null;
    const from = file.platform ?? null;
    const samePlatform = from !== null && from === here;
    const keepsOwn = (key: string): boolean => isMachineOnlyKey(key) || (!samePlatform && isDeviceLocalKey(key));
    const deviceSettings = storage.getItem(SETTINGS_KEY);
    // This device's settings stay where they are until the merged ones take their place: a write that fails (a full
    // storage) is followed by another try, which merges this device's own rows again.
    for (const key of savedKeys(storage)) if (key !== SETTINGS_KEY && !keepsOwn(key)) storage.removeItem(key);
    for (const [key, value] of Object.entries(file.localStorage)) {
      if (keepsOwn(key) || isClearedByImport(key)) continue;
      if (key !== SETTINGS_KEY) storage.setItem(key, value);
    }
    // The settings record goes last, also when the file has none: this device's own rows are kept either way.
    const settings = mergeSettingsForPlatform(file.localStorage[SETTINGS_KEY] ?? null, deviceSettings, from, here);
    if (settings !== null) storage.setItem(SETTINGS_KEY, settings);
    else storage.removeItem(SETTINGS_KEY);
  }
  return total;
}
