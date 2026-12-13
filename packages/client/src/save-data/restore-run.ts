/**
 * The restore itself, in the page that comes up for it: run by the session gate once no other session of the game is left,
 * before this one has opened a store, started a worker or read a setting (`session-start.ts`).
 */
import { IdbReplaceStaging } from "../sync/sync-replace-staging.js";
import { leavePendingMods } from "./pending-mods.js";
import { browserSaveDataDeps, importSaveData, type SaveDataDeps } from "./save-data.js";
import type { SaveFile } from "./save-file.js";

/**
 * A sync join one of the closed pages was in the middle of holds the records it deleted, for the next start to put back
 * (`SyncService.#recoverReplace`). Those are the old data: the old link still goes back then, but no record, nor the old
 * sync state, beside which every record the file lacks would look deleted here. That state goes before the first write, for
 * an import that ends half way; the records, until then the only copy there is, after the last.
 */
async function withoutJoin(staging: IdbReplaceStaging, replace: () => Promise<void>): Promise<void> {
  const staged = await staging.read();
  const join = staged && !staged.committed ? { ...staged, kept: null } : null;
  if (join) {
    await staging.write(join);
    // `write` forgets them.
    if (join.writes) await staging.recordWrites(join.writes, join.operation);
  }
  await replace();
  // What its first sync wrote goes too: undoing that would delete those keys from the restored data.
  if (join) await staging.write({ ...join, records: [], before: [] });
}

/** Replaces this device's save data with `file` and leaves what the starting app has to offer after it. */
export async function runRestore(
  file: SaveFile,
  deps: SaveDataDeps = browserSaveDataDeps(),
  leaveMods: (packs: readonly unknown[]) => void = (packs) => leavePendingMods(packs),
): Promise<void> {
  await withoutJoin(new IdbReplaceStaging(deps.indexedDB), async () => {
    await importSaveData(file, deps);
    // All of them: which are missing, or here and not loading, only the started app can tell (`missingModsStepOf`).
    leaveMods(file.packs ?? []);
  });
}
