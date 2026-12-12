/**
 * The first thing the page does (`main.ts`): counts itself in as a session (`session-gate.ts`) and runs the restore there is
 * to run first: the one the page before it was reloaded for (`restore-request.ts`), or one that began on this device and
 * did not end (`staged-restore.ts`), whichever tab it was in. The first may be refused, and the game starts with its data
 * as it was; the second is done, or the player gives it up knowing the data is incomplete. Save data opens over Title to
 * say what went wrong (`pending-mods.ts`).
 */
import { olderTabs } from "./older-tabs.js";
import { leaveRestoreFailure } from "./pending-mods.js";
import type { RestoreRefusal } from "./restore-request.js";
// Not loaded on demand: `main.ts` waits for this module, and a chunk that shared one with `main.ts` would wait for that.
import { runRestore } from "./restore-run.js";
import { bootRestoreWait } from "./restore-wait.js";
import { sessionGate, type RestoreJob, type RestoreWait, type SessionGate } from "./session-gate.js";
import {
  beginRestore,
  begunRestore,
  clearBegunRestore,
  clearStagedMark,
  dropStagedFile,
  isStale,
  noteBegunRestore,
  stagedFile,
  stagedMark,
  type MarkStorage,
  type StagedFile,
} from "./staged-restore.js";
import type { SaveFile } from "./save-file.js";

/** Reading the file back may not hang the start (#871: an IndexedDB open that never settles on iOS). */
const READ_MS = 10_000;
/** An import that takes longer may be hung: the player may reload. */
const HUNG_MS = 30_000;
/** Pages that take up one import unasked: past that it is what ends them. */
export const RESTORE_TRIES = 3;

export interface SessionStartDeps {
  readonly gate: Pick<SessionGate, "start">;
  readonly wait: RestoreWait;
  readonly run: (file: SaveFile) => Promise<void>;
  readonly fail: (reason: RestoreRefusal) => void;
  readonly reload: () => void;
  /** This page's databases would not open: its look for an older version's tabs is still held back by one. */
  readonly held?: () => boolean;
  readonly marks?: MarkStorage | null;
  readonly local?: MarkStorage | null;
  readonly indexedDB?: IDBFactory;
  readonly hungMs?: number;
}

const browserDeps = (): SessionStartDeps => ({
  gate: sessionGate,
  wait: bootRestoreWait(),
  run: (file) => runRestore(file),
  fail: (reason) => leaveRestoreFailure(reason),
  reload: () => location.reload(),
  held: () => olderTabs.held,
});

/** The end of the import `id`, whatever it was. */
function over(id: string, d: SessionStartDeps): void {
  if (begunRestore(d.local) === id) clearBegunRestore(d.local);
  if (stagedMark(d.marks)?.id === id) clearStagedMark(d.marks);
  void dropStagedFile(id, d.indexedDB).catch(() => undefined);
}

function refuse(reason: RestoreRefusal, id: string, d: SessionStartDeps): null {
  d.fail(reason);
  over(id, d);
  return null;
}

/** An import that has begun ends only done or on the player's word: another page for it, until they start the game. */
async function unfinished(id: string, d: SessionStartDeps): Promise<null> {
  while (await d.wait.ask()) {
    d.reload();
    await new Promise((resolve) => setTimeout(resolve, READ_MS));
  }
  return refuse("interrupted", id, d);
}

/** The import of the staged file `id`, or null where there is none to do. `flagged`: it has begun, and this device says so. */
async function jobFor(id: string, flagged: boolean, d: SessionStartDeps): Promise<RestoreJob | null> {
  const ended = (): boolean => flagged && begunRestore(d.local) !== id;
  let staged: StagedFile | null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Read before anyone is asked to leave for it.
    const late = new Promise<never>((_, reject) => (timer = setTimeout(reject, READ_MS)));
    staged = await Promise.race([stagedFile(id, d.indexedDB), late]);
  } catch {
    // It may have begun since, in the tab this one is a copy of.
    if (!flagged && begunRestore(d.local) !== id) return refuse("not-kept", id, d);
    // Asked as a job: another page may be at this very import, and it is not given up under that one.
    const ask = async (): Promise<void> => void (await unfinished(id, d));
    const refused: RestoreJob["refused"] = async (why) => void (why === "other-tabs" && (await ask()));
    return { over: () => begunRestore(d.local) !== id, work: ask, refused };
  } finally {
    clearTimeout(timer);
  }
  // Finished by another page between the two looks.
  if (!staged && ended()) return null;
  if (!staged) return refuse(flagged ? "interrupted" : "not-kept", id, d);
  if (isStale(staged)) return refuse("expired", id, d);
  const begun = flagged || staged.begun !== undefined;
  const { file } = staged;

  /** With a way out of a hung one, though never into the game: its writes may still come. */
  const watched = async <T>(step: Promise<T>): Promise<T> => {
    const hung = setTimeout(() => d.wait.show("here", d.reload), d.hungMs ?? HUNG_MS);
    return step.finally(() => clearTimeout(hung));
  };
  return {
    over: ended,
    refused: async (why) => {
      if (!begun) return void refuse(why, id, d);
      // Without locks nobody knows whether a page is still at it, so it is neither done here nor given up: its file and the
      // note that it has begun stay, and the gate lets no game start beside them.
      if (why === "other-tabs") await unfinished(id, d);
    },
    work: async (alone) => {
      // An older one that did not end, in another tab: this one replaces all of it, or leaves it as unfinished as it was.
      const older = begunRestore(d.local);
      const leave = (reason: RestoreRefusal): void => {
        // First, so that there is no moment without a note: `over` clears only this one's.
        if (older !== null && older !== id) noteBegunRestore(older, d.local);
        refuse(reason, id, d);
      };
      const pages = await watched(beginRestore(id, d.local, d.indexedDB)).catch(() => undefined);
      // Imported meanwhile, by another page.
      if (pages === null) return over(id, d);
      // Not without the note, which keeps other pages from starting.
      if (pages === undefined && (!begun || begunRestore(d.local) !== id)) {
        return void (begun ? await unfinished(id, d) : leave("not-kept"));
      }
      try {
        await watched(alone());
      } catch {
        return void (begun ? await unfinished(id, d) : leave("other-tabs"));
      }
      // A long wait for the others is no sign that the import hangs.
      d.wait.show("here");
      // From the first write on there is nothing left of the older one to finish.
      if (older !== null && older !== id) void dropStagedFile(older, d.indexedDB).catch(() => undefined);
      let go = (pages ?? 1) <= RESTORE_TRIES;
      for (;;) {
        try {
          if (go) {
            await watched(d.run(file));
            return over(id, d);
          }
        } catch (error) {
          console.error("The save-data import failed", error);
        }
        go = await d.wait.ask();
        if (!go) return void refuse("interrupted", id, d);
        d.wait.show("here");
      }
    },
  };
}

/** Resolves once this page may open its stores. Never rejects. */
export async function startSession(d: SessionStartDeps = browserDeps()): Promise<void> {
  const mark = stagedMark(d.marks);
  const begun = begunRestore(d.local);
  let job = mark && (await jobFor(mark.id, begun === mark.id, d));
  if (!job && begun !== null && begun !== mark?.id) job = await jobFor(begun, true, d);
  await d.gate.start(d.wait, job);
  if (job) clearStagedMark(d.marks);
  if (d.held?.()) {
    // Refused, and settled: the next page starts the game, and says why.
    d.reload();
    await new Promise((resolve) => setTimeout(resolve, READ_MS));
  }
  // Has an import begun elsewhere while this page waited for it, and not ended? Or this page's own, which had no locks then?
  const left = begunRestore(d.local);
  if (left === null || (left === begun && !job)) return;
  // Nothing is open here yet: the next page finishes it.
  d.reload();
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  await unfinished(left, d);
  d.wait.hide();
}
