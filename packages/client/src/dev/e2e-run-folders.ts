/**
 * The pure half of the e2e suite's run folders (`e2e/temp-folders.ts`), here so its tests run with the client's: it
 * picks folders to delete from the computer's shared temp folder, where other runs keep theirs.
 */

/** Every run folder's name starts with this, and nothing else's does. */
export const RUN_FOLDER_PREFIX = "mc-e2e-run-";

/** Far longer than any run, so a folder this old is never one of a run still going. */
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000;

export interface TempEntry {
  readonly name: string;
  /** When it last changed, in epoch milliseconds. */
  readonly changedAt: number;
}

/** The run folders left by runs that were killed before they could delete them. */
export function abandonedRunFolders(entries: readonly TempEntry[], now: number): string[] {
  return entries
    .filter((entry) => entry.name.startsWith(RUN_FOLDER_PREFIX) && now - entry.changedAt > ABANDONED_AFTER_MS)
    .map((entry) => entry.name);
}
