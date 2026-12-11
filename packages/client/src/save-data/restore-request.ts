/**
 * Replace, in the page the player pressed it in: nothing here is replaced. It asks whether every other open session of the
 * game can get out of the way (a refusal costs nobody anything: nothing is reloaded yet), puts the file away for the page
 * that follows and reloads into it (`staged-restore.ts` says why). It neither pauses sync nor takes sync's lock: this page's
 * sync ends with the page, and so does every other tab's before the new page writes, a question one of them has open
 * included. A sync run cut off there is one the next start repeats, like one cut off by closing the tab.
 */
import type { SaveFile } from "./save-file.js";
import type { StagedMark } from "./staged-restore.js";

/** Why a restore did not happen, in words the Save data page has (`view/save-data-model.ts`). */
export type RestoreRefusal =
  /** Another tab or window is open and does not answer, or did not go. Nothing was replaced. */
  | "other-tabs"
  /** The file could not be kept for the reload. Nothing was replaced. */
  | "not-kept"
  /** The page did not reload. Nothing was replaced. */
  | "no-reload"
  /** Page after page ended before the restore did. What is here may be in part the old data. */
  | "interrupted";

export class RestoreRefused extends Error {
  constructor(readonly reason: RestoreRefusal) {
    super(`The save data was not restored: ${reason}`);
  }
}

export interface RestoreRequestDeps {
  /** Throws `OtherSessionsOpen` (`SessionGate.askOthers`). */
  readonly askOthers: () => Promise<{ readonly loose: boolean }>;
  readonly stage: (id: string, file: SaveFile) => Promise<void>;
  readonly mark: (mark: StagedMark) => boolean;
  readonly unmark: () => void;
  /** Waits (not for long) for the game's queued writes: after a refusal in the new page they are still wanted. */
  readonly flush: () => Promise<void>;
  readonly reload: () => void;
  readonly reloadMs?: number;
}

/** A page still here this long after its reload is not going. */
export const RELOAD_MS = 5000;

/** Stages `file` and reloads. Only ever settles by rejecting: this page is staying, with nothing replaced. */
export async function requestRestore(file: SaveFile, deps: RestoreRequestDeps): Promise<never> {
  const { loose } = await deps.askOthers();
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  try {
    await deps.stage(id, file);
  } catch {
    throw new RestoreRefused("not-kept");
  }
  await deps.flush();
  if (!deps.mark({ id, loose, tries: 0 })) throw new RestoreRefused("not-kept");
  try {
    deps.reload();
    await new Promise((resolve) => setTimeout(resolve, deps.reloadMs ?? RELOAD_MS));
  } catch {
    // Said below.
  }
  deps.unmark();
  throw new RestoreRefused("no-reload");
}
