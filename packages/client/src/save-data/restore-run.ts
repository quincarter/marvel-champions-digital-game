/**
 * The restore itself, in the page that comes up for it: run by the session gate once no other session of the game is left,
 * before this one has opened a store, started a worker or read a setting (`session-start.ts`). Loaded only for that.
 */
import { IdbReplaceStaging, type ReplaceStagingStore } from "../sync/sync-replace-staging.js";
import { leavePendingMods } from "./pending-mods.js";
import { browserSaveDataDeps, importSaveData, type SaveDataDeps } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

/**
 * A sync join one of the closed pages was in the middle of holds the records it deleted, for the next start to put back
 * (`SyncService.#recoverReplace`). Those are the old data: the old link still goes back then, but no record, nor the old
 * sync state, beside which every record the file lacks would look deleted here.
 */
async function forgetJoinRecords(staging: ReplaceStagingStore): Promise<void> {
  const staged = await staging.read();
  if (!staged || staged.committed) return;
  // `write` forgets what the join's first sync wrote, too: undoing it would delete those keys from the restored data.
  await staging.write({ ...staged, records: [], before: [], kept: null });
}

/** Replaces this device's save data with `file` and leaves what the starting app has to offer after it. */
export async function runRestore(
  file: SaveFile,
  deps: SaveDataDeps = browserSaveDataDeps(),
  leaveMods: (packs: readonly unknown[]) => void = (packs) => leavePendingMods(packs),
): Promise<void> {
  const { missingPacks } = await importSaveData(file, deps);
  await forgetJoinRecords(new IdbReplaceStaging(deps.indexedDB));
  leaveMods(missingPacks);
}
