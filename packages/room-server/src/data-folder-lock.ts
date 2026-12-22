import { DatabaseSync } from "node:sqlite";

/**
 * Keeps a second server off the same data folder: two would write over each other's rooms. The system lets go of the lock
 * when the process ends, however it ends. Returns null when another server has it.
 *
 * A folder that can't be locked at all (some network drives) is taken as free, as it was before there was a lock.
 */
export function lockDataFolder(file: string): { release(): void } | null {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(file);
    db.exec("PRAGMA busy_timeout = 0; BEGIN EXCLUSIVE");
  } catch (error) {
    db?.close();
    // SQLITE_BUSY, in the low byte of SQLite's extended codes.
    if (((error as { errcode?: number }).errcode ?? 0) % 256 === 5) return null;
    return { release: () => undefined };
  }
  const held = db;
  return { release: () => held.close() };
}
