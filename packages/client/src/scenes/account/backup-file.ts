/**
 * The Account page's export, the same file as Settings > Save data: the existing-saves question's backup and "Export my
 * data" both go through it.
 */
import { deliverSaveFile } from "../../save-data/file-transfer.js";
import { exportSaveData } from "../../save-data/save-data.js";
import type { SaveFile } from "../../save-data/save-file.js";

/** Writes this device's save file (or `ready`, one already made) out. `error` is undefined when it went out. */
export async function writeBackupFile(
  ready: SaveFile | null = null,
): Promise<{ readonly file: SaveFile | null; readonly error: unknown }> {
  let file = ready;
  try {
    file ??= await exportSaveData();
    await deliverSaveFile(file);
    return { file, error: undefined };
  } catch (caught) {
    return { file, error: caught ?? new Error("unknown error") };
  }
}
