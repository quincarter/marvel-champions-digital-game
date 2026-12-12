/**
 * Replace, in the page the player pressed it in: nothing here is replaced. It asks whether every other open session of the
 * game can get out of the way (a refusal costs nobody anything: nothing is reloaded yet), puts the file away for the page
 * that follows and reloads into it (`staged-restore.ts` says why). It neither pauses sync nor takes sync's lock: this page's
 * sync ends with the page, and so does every other tab's before the new page writes, a question one of them has open
 * included. A sync run cut off there is one the next start repeats, like one cut off by closing the tab.
 */
import type { SaveFile } from "./save-file.js";
import { within } from "./session-gate.js";
import type { StagedMark } from "./staged-restore.js";

/** Why a restore did not happen, in words the Save data page has (`view/save-data-model.ts`). */
export type RestoreRefusal =
  /** Another tab or window is open and does not answer, or did not go. Nothing was replaced. */
  | "other-tabs"
  /** This browser has no Web Locks that work, so no page can know it is the only one. Nothing was replaced. */
  | "no-locks"
  /** The site does not answer, and the page has to come from it again. Nothing was replaced. */
  | "offline"
  /** The file could not be kept for the reload. Nothing was replaced. */
  | "not-kept"
  /** The page has not reloaded. Nothing was replaced. */
  | "no-reload"
  /** The file waited longer than `STAGED_MS`. Nothing was replaced. */
  | "expired"
  /** It began and did not end, and the player gave it up. What is here is in part the old data. */
  | "interrupted";

export class RestoreRefused extends Error {
  constructor(readonly reason: RestoreRefusal) {
    super(`The save data was not restored: ${reason}`);
  }
}

/** How long the site has to answer that it is there. */
const REACH_MS = 8000;

/**
 * Whether a reload would bring the game back. In a browser the page comes from the site, and nothing of it is kept for
 * offline, so a reload without a connection, or while the server is down (5xx), leaves an error page in the place of the
 * game; an app has its own copy. Any other answer will do: some hosts serve the game from their 404 page.
 */
export async function canReloadPage(
  app: boolean,
  url: string,
  request: (url: string, init: RequestInit) => Promise<{ readonly status: number }> = (to, init) => fetch(to, init),
  ms = REACH_MS,
): Promise<boolean> {
  if (app) return true;
  try {
    const { status } = await request(url, { cache: "no-store", signal: AbortSignal.timeout(ms) });
    return status < 500;
  } catch {
    return false;
  }
}

export interface RestoreRequestDeps {
  /** Whether the reload this ends in would bring the game back (`canReloadPage`). */
  readonly canReload: () => Promise<boolean>;
  /** Throws `OtherSessionsOpen` or `NoTabLocks` (`SessionGate.askOthers`). */
  readonly askOthers: () => Promise<void>;
  readonly stage: (id: string, file: SaveFile) => Promise<void>;
  readonly mark: (mark: StagedMark) => boolean;
  readonly unmark: () => void;
  readonly drop: (id: string) => Promise<void>;
  /** Calls back as the page goes, until the returned function is called. */
  readonly onLeaving: (leaving: () => void) => () => void;
  /** Waits (not for long) for the game's queued writes: after a refusal in the new page they are still wanted. */
  readonly flush: () => Promise<void>;
  readonly reload: () => void;
  readonly stageMs?: number;
  readonly reloadMs?: number;
  readonly lateMs?: number;
}

/**
 * Putting the file away may not hold the player for good (#871: an IndexedDB open that never settles on iOS), and a big file
 * on a slow phone has its time.
 */
const STAGE_MS = 30_000;
/** A page still here this long after its reload may not be going: the player is told. */
const RELOAD_MS = 5000;
/** A reload that comes later still is not for the import. */
const LATE_MS = 60_000;

/** Gives up the last request, whose reload may still come. */
let giveUpLast: () => void = () => undefined;

/** Stages `file` and reloads. Only ever settles by rejecting: this page is staying, with nothing replaced. */
export async function requestRestore(file: SaveFile, deps: RestoreRequestDeps): Promise<never> {
  giveUpLast();
  // First: every other tab reloads for the import as well.
  if (!(await deps.canReload())) throw new RestoreRefused("offline");
  await deps.askOthers();
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const staging = deps.stage(id, file);
  const kept = await within(
    staging.then(() => true),
    deps.stageMs ?? STAGE_MS,
    false,
  ).catch(() => false);
  if (!kept) {
    // One that still lands restores nothing: pages go by the mark, and this one gets none. It only takes up room.
    void staging.then(() => deps.drop(id)).catch(() => undefined);
    throw new RestoreRefused("not-kept");
  }
  await deps.flush();
  const mark = { id };
  if (!deps.mark(mark)) {
    void deps.drop(id).catch(() => undefined);
    throw new RestoreRefused("not-kept");
  }
  try {
    deps.reload();
    await new Promise((resolve) => setTimeout(resolve, deps.reloadMs ?? RELOAD_MS));
  } catch {
    // Said below.
  }
  // The player has the game back, so no mark; but if the page goes after all, it goes for the import, as they were told.
  deps.unmark();
  const stay = deps.onLeaving(() => deps.mark(mark));
  giveUpLast = () => {
    clearTimeout(late);
    stay();
    void deps.drop(id).catch(() => undefined);
  };
  const late = setTimeout(giveUpLast, deps.lateMs ?? LATE_MS);
  throw new RestoreRefused("no-reload");
}
