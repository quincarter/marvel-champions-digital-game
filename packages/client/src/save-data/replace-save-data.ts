/**
 * An import, from the player's Replace to the reload that must follow it (PR #1447 review). The running session was read
 * from the data the import replaces, so nothing of it may sync or write afterwards: a sync run that began before would
 * take every row the file lacks for a deletion and push tombstones, and a cached record written back whole would undo the
 * restore. So the whole of it runs with device sync paused under the tabs' lock and `mc-*` sealed, and on success neither
 * is ever given back: the page reloads at once, and only its going lets the lock go. The game's other open
 * tabs are gone before any of it begins, and none can start until this page has (`session-gate.ts`). Whatever is left to do (offering the
 * mods the file lists and this device lacks) is left for the reloaded app (`pending-mods.ts`).
 */
import { leavePendingMods } from "./pending-mods.js";
import type { ImportResult, KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import type { SealedStorage } from "./storage-seal.js";

export interface ReplaceSaveDataDeps {
  /** Runs `work` with no other session of the game open, or refuses (`SessionGate.whileAlone`). */
  readonly whileAlone: <T>(work: () => Promise<T>) => Promise<T>;
  /** Runs `work` with no sync run in progress, and none starting until it settles (`whileSaveDataReplaced`). */
  readonly whileSyncPaused: <T>(work: () => Promise<T>) => Promise<T>;
  readonly seal: () => SealedStorage;
  readonly importData: (file: SaveFile, storage: KeyValueStorage | null) => Promise<ImportResult>;
  /** Keeps the missing mods for the reloaded page (`leavePendingMods`). */
  readonly leaveMods?: typeof leavePendingMods;
  readonly reload: () => void;
}

/** Replaces this device's save data with `file` and reloads. Only ever settles by rejecting: the import failed. */
export function replaceSaveData(file: SaveFile, deps: ReplaceSaveDataDeps): Promise<never> {
  const replace = async (): Promise<never> => {
    const sealed = deps.seal();
    try {
      const { missingPacks } = await deps.importData(file, sealed.storage);
      (deps.leaveMods ?? leavePendingMods)(missingPacks);
      deps.reload();
    } catch (error) {
      sealed.release();
      throw error;
    }
    // Scripts may still run until the page is gone: never settling is what keeps sync paused and the seal on till then.
    return new Promise<never>(() => undefined);
  };
  // In this order: only then is this tab's own sync all there is to wait for, not a question left open in another.
  return deps.whileAlone(() => deps.whileSyncPaused(replace));
}
