/**
 * The first thing the page does (`main.ts`): counts itself in as a session (`session-gate.ts`) and, where the page before it
 * was reloaded for one (`restore-request.ts`), runs the restore first. Whatever goes wrong, the game starts, and Save data
 * opens over Title to say what did (`pending-mods.ts`).
 */
import { leaveRestoreFailure, type RestoreFailure } from "./pending-mods.js";
import { RestoreRefused } from "./restore-request.js";
import { bootRestoreWait } from "./restore-wait.js";
import { OtherSessionsOpen, sessionGate, type RestoreJob, type RestoreWait, type SessionGate } from "./session-gate.js";
import {
  clearStagedMark,
  dropStagedFile,
  setStagedMark,
  stagedFile,
  stagedMark,
  type MarkStorage,
} from "./staged-restore.js";
import type { SaveFile } from "./save-file.js";

/** Reading the file back may not hang the start (#871: an IndexedDB open that never settles on iOS). */
const READ_MS = 10_000;
/** Pages that may take up one restore: past that it is what ends them. */
export const RESTORE_TRIES = 3;

export interface SessionStartDeps {
  readonly gate: Pick<SessionGate, "start">;
  readonly wait: RestoreWait;
  readonly run: (file: SaveFile) => Promise<void>;
  readonly fail: (failure: RestoreFailure) => void;
  readonly marks?: MarkStorage | null;
  readonly indexedDB?: IDBFactory;
}

function failureOf(error: unknown): RestoreFailure {
  if (error instanceof OtherSessionsOpen) return { reason: "other-tabs" };
  if (error instanceof RestoreRefused) return { reason: error.reason };
  return { detail: error instanceof Error ? error.message : String(error) };
}

const browserDeps = (): SessionStartDeps => ({
  gate: sessionGate,
  wait: bootRestoreWait(),
  // Its own chunk: an ordinary start loads none of it.
  run: async (file) => (await import("./restore-run.js")).runRestore(file),
  fail: (failure) => leaveRestoreFailure(failure),
});

/** The restore this page is here for, or null. */
async function jobOf(deps: SessionStartDeps): Promise<RestoreJob | null> {
  const mark = stagedMark(deps.marks);
  if (!mark) return null;
  const { id } = mark;
  const over = async (): Promise<void> => {
    clearStagedMark(deps.marks);
    await dropStagedFile(id, deps.indexedDB).catch(() => undefined);
  };
  const failed = (error: unknown): void => {
    deps.fail(failureOf(error));
    void over();
  };
  if (mark.tries >= RESTORE_TRIES) {
    failed(new RestoreRefused("interrupted"));
    return null;
  }
  setStagedMark({ ...mark, tries: mark.tries + 1 }, deps.marks);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RestoreRefused("not-kept")), READ_MS);
  });
  try {
    // Read before anyone is asked to leave for it.
    const file = await Promise.race([stagedFile(id, deps.indexedDB), late]);
    // Done already, and only the mark was left.
    if (!file) return (clearStagedMark(deps.marks), null);
    return {
      loose: mark.loose,
      failed,
      work: async () => {
        await deps.run(file);
        await over();
      },
    };
  } catch {
    failed(new RestoreRefused("not-kept"));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Resolves once this page may open its stores. Never rejects. */
export async function startSession(deps: SessionStartDeps = browserDeps()): Promise<void> {
  await deps.gate.start(deps.wait, await jobOf(deps));
}
