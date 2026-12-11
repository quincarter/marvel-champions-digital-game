/**
 * Holds this page's other writers off the save data's `localStorage` entries while an import replaces them and until the
 * page has reloaded (PR #1447 review). Settings, unlocks, guide preferences and the rest each keep their record in memory and
 * write it back whole, so one write from the old session after the import would put the old record over the restored one.
 * There are some thirty such writers, so the seal sits under them: the storage's own `setItem`, `removeItem` and `clear`
 * do nothing for an `mc-*` key while it holds (`clear` does nothing at all). Keys that are not `mc-*` (the recovery code, an
 * account session) and the ones about this machine (`isDeviceLocalKey`: the desktop crash guard clears its mark as the page
 * goes) are written as ever. It covers `localStorage` in this page only: not IndexedDB, and not another tab, which is told
 * to reload instead (`session-gate.ts`).
 */
import { SAVED_LOCAL_STORAGE_PREFIX } from "./databases.js";
import { isDeviceLocalKey } from "./platform-settings.js";
import type { KeyValueStorage } from "./save-data.js";

export interface SealedStorage {
  /** The same storage, past the seal: what the import writes through. Null where there is no `localStorage`. */
  readonly storage: KeyValueStorage | null;
  /** Lets the other writers back in (an import that failed). */
  release(): void;
}

interface StorageMethods {
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear?(): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isSealed = (key: string): boolean => key.startsWith(SAVED_LOCAL_STORAGE_PREFIX) && !isDeviceLocalKey(key);

export function sealSaveDataStorage(target: KeyValueStorage | null = browserStorage()): SealedStorage {
  if (!target) return { storage: null, release: () => undefined };
  // On the prototype: assigning a method to a browser's `Storage` object would store an entry of that name instead.
  const proto = Object.getPrototypeOf(target) as StorageMethods;
  const { setItem, removeItem, clear } = proto;
  proto.setItem = function (this: unknown, key: string, value: string): void {
    if (this !== target || !isSealed(String(key))) setItem.call(this as StorageMethods, key, value);
  };
  proto.removeItem = function (this: unknown, key: string): void {
    if (this !== target || !isSealed(String(key))) removeItem.call(this as StorageMethods, key);
  };
  if (clear) {
    proto.clear = function (this: unknown): void {
      if (this !== target) clear.call(this as StorageMethods);
    };
  }
  return {
    storage: {
      get length() {
        return target.length;
      },
      key: (index) => target.key(index),
      getItem: (key) => target.getItem(key),
      setItem: (key, value) => setItem.call(target, key, value),
      removeItem: (key) => removeItem.call(target, key),
    },
    release: () => {
      proto.setItem = setItem;
      proto.removeItem = removeItem;
      if (clear) proto.clear = clear;
    },
  };
}
