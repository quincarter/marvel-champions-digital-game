/**
 * The game's open tabs and windows ("sessions"), and an import in one of them (PR #1447 review). Every session holds copies
 * of settings, unlocks and games read before the import, and writes them back at any time, its workers into IndexedDB too.
 * So an import runs only while no other session of this origin exists: not asked to be quiet, gone.
 *
 * With Web Locks (every current browser, and the webviews the apps ship in):
 *  - Every session holds `SESSION_LOCK` shared from before it opens a store or worker (`start`) until its page is gone.
 *  - An import (`whileAlone`) takes `RESTORE_LOCK`, so only one tab ever tries; says "restoring" over and over, at which
 *    every other session seals its `mc-*` writes and reloads; gives up its own share of `SESSION_LOCK`; and asks for it
 *    exclusively. The grant is the proof that no session is left, whatever messages were lost. It keeps both locks until its
 *    own reload takes the page away. A tab that crashes or is closed half way lets them go the same way.
 *  - A session starting meanwhile waits in `start`, having opened nothing, behind the exclusive request.
 *  - A session that does not go (a frozen tab) keeps its share, so the grant never comes: `OtherSessionsOpen` after
 *    `aloneMs`, nothing replaced, this tab's share taken back.
 * Only the holder of `RESTORE_LOCK` ever lacks its share while its page lives, so two tabs that import at once can neither
 * deadlock nor let each other through. The order is always these two, then sync's `LINK_LOCK` (`whileSyncPaused`), which
 * no other session is left to hold.
 *
 * Without Web Locks (or where requests fail) the messages are all there is: each session that hears "restoring" answers
 * "closing", reloads, and answers "waiting" from its new page, which holds its start until the messages stop. The import
 * waits for every "closing" to come back as "waiting". Guaranteed there: a session that answers is gone before anything is
 * replaced. NOT guaranteed: one too frozen to answer within `answerMs`, and one opened during the import, which starts and
 * is only then told to reload. Without `BroadcastChannel` too, nothing is known of other sessions and the import just runs.
 *
 * Never covered: a tab still running a version of the game from before this file, which takes no lock and hears nothing.
 *
 * `start` must never strand the player (#871): nobody holding the lock, no wait; a lock that does not come while nothing
 * says a restore is running is a broken API, and the game starts without it; and where one is said to be running but no
 * word comes from it for `silentMs`, the player may start anyway.
 */
import { sealSaveDataStorage, type SealedStorage } from "./storage-seal.js";

/** Held shared by every session, exclusively by an import. */
export const SESSION_LOCK = "mc-session";
/** Held by the one tab that is importing or waiting to. */
export const RESTORE_LOCK = "mc-session-restore";
const CHANNEL = "mc-session";
/** In `sessionStorage`: this tab reloaded for an import in another (its id in the answers), and must wait it out. */
export const CLOSED_FOR_RESTORE = "mcrestore.closed-for";

/** The part of the Web Locks API used here. */
export interface SessionLocks {
  request<T>(
    name: string,
    options: { readonly mode?: "shared" | "exclusive"; readonly ifAvailable?: boolean; readonly signal?: AbortSignal },
    callback: (lock: unknown) => Promise<T>,
  ): Promise<T>;
  query(): Promise<{
    readonly held?: readonly { readonly name?: string; readonly mode?: string }[];
    readonly pending?: readonly { readonly name?: string; readonly mode?: string }[];
  }>;
}

export type SessionMessage =
  /** `tab` is importing, or (not `working` yet) waiting for the others to go. `locked`: it holds `RESTORE_LOCK`. */
  | { readonly type: "restoring"; readonly tab: string; readonly working: boolean; readonly locked: boolean }
  /** The session `id` heard it and is reloading; its page that was is gone once the same id is "waiting". */
  | { readonly type: "closing"; readonly id: string }
  | { readonly type: "waiting"; readonly id: string };

export interface SessionChannel {
  onmessage: ((event: { readonly data: SessionMessage }) => void) | null;
  postMessage(message: SessionMessage): void;
}

export interface SessionTimes {
  /** How long the lock may take before `start` asks why: longer than a reloaded page's own old lock needs to go. */
  readonly graceMs: number;
  /** Between looks at the locks while `start` waits. */
  readonly lookMs: number;
  /** How long `query` may take to answer. */
  readonly queryMs: number;
  /** Between two "restoring" messages. */
  readonly beatMs: number;
  /** No "restoring" for this long: it is over (a hidden tab's timers run once a second). */
  readonly quietMs: number;
  /** No "restoring" for this long though the locks say so: offer to start anyway. Past a hidden tab's once a minute. */
  readonly silentMs: number;
  /** How long an import waits for the other sessions to be gone. */
  readonly aloneMs: number;
  /** Without locks: how long other sessions have to answer. */
  readonly answerMs: number;
}

export const SESSION_TIMES: SessionTimes = {
  graceMs: 250,
  lookMs: 1000,
  queryMs: 2000,
  beatMs: 400,
  quietMs: 2500,
  silentMs: 90_000,
  aloneMs: 10_000,
  answerMs: 1500,
};

/** What `start` shows while it waits; `skip` starts the game regardless. */
export interface RestoreWait {
  show(skip: (() => void) | null): void;
  hide(): void;
}

export interface SessionGateDeps {
  readonly locks: SessionLocks | null;
  readonly open: () => SessionChannel | null;
  readonly marker: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  readonly seal: () => SealedStorage;
  readonly reload: () => void;
  readonly times?: Partial<SessionTimes>;
}

/** Thrown by `whileAlone`: another session is still open. Nothing was run. */
export class OtherSessionsOpen extends Error {
  constructor() {
    super("The game is still open in another tab or window.");
  }
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const never = (): Promise<never> => new Promise<never>(() => undefined);
const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** `promise`'s value, or `late` if it takes longer than `ms`. */
function within<T, L>(promise: Promise<T>, ms: number, late: L): Promise<T | L> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(late), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export class SessionGate {
  readonly #d: SessionGateDeps;
  readonly #times: SessionTimes;
  readonly #tab = newId();
  #channel: SessionChannel | null = null;
  /** Gives this session's share of the lock back; null while it has none. */
  #release: (() => void) | null = null;
  /** The session has started: it has stores open, so a restore elsewhere means it must go. */
  #open = false;
  #leaving = false;
  /** This tab's own import: null, or whether its work has begun. */
  #restoring: { working: boolean } | null = null;
  #lastBeat = Number.NEGATIVE_INFINITY;
  /** This tab's id in its answers, while it waits out the import it reloaded for. */
  #closedFor: string | null = null;
  /** The answers an import without locks still waits for. */
  readonly #closing = new Set<string>();

  constructor(deps: SessionGateDeps) {
    this.#d = deps;
    this.#times = { ...SESSION_TIMES, ...deps.times };
  }

  /** Resolves once this session may open its stores. Never rejects. Call it once, before anything else. */
  async start(wait: RestoreWait): Promise<void> {
    this.#listen();
    this.#closedFor = this.#takeMarker();
    let skip!: () => void;
    const skipped = new Promise<"skipped">((resolve) => (skip = () => resolve("skipped")));
    if (this.#d.locks) await this.#awaitShare(this.#d.locks, wait, skip, skipped);
    // Without its share, a tab that reloaded for an import has only the messages to say when that is over.
    if (this.#closedFor !== null && !this.#release) {
      const from = performance.now();
      this.#post({ type: "waiting", id: this.#closedFor });
      while (performance.now() - Math.max(from, this.#lastBeat) < this.#times.quietMs) {
        wait.show(null);
        if ((await within(skipped, Math.min(this.#times.beatMs, this.#times.quietMs), null)) !== null) break;
      }
    }
    this.#closedFor = null;
    this.#open = true;
    wait.hide();
  }

  async #awaitShare(
    locks: SessionLocks,
    wait: RestoreWait,
    skip: () => void,
    skipped: Promise<"skipped">,
  ): Promise<void> {
    const share = this.#takeShare(locks).then(
      () => "held" as const,
      () => "refused" as const,
    );
    if ((await within(share, this.#times.graceMs, null)) !== null) return;
    const from = performance.now();
    let unexplained = 0;
    for (;;) {
      if (await this.#restoreRunning(locks)) {
        unexplained = 0;
        const silent = performance.now() - Math.max(from, this.#lastBeat) >= this.#times.silentMs;
        wait.show(silent ? skip : null);
      } else if (++unexplained > 1) {
        // Twice nothing in the way of the lock, and still no lock: the API does not work here. If it comes yet, it is kept.
        return;
      }
      if ((await within(Promise.race([share, skipped]), this.#times.lookMs, null)) !== null) return;
    }
  }

  /** Whether an import is what keeps the lock: it holds it or is queued for it, or says so itself. */
  async #restoreRunning(locks: SessionLocks): Promise<boolean> {
    if (performance.now() - this.#lastBeat < this.#times.quietMs) return true;
    try {
      const state = await within(locks.query(), this.#times.queryMs, null);
      return [...(state?.held ?? []), ...(state?.pending ?? [])].some(
        (lock) => lock.name === SESSION_LOCK && lock.mode === "exclusive",
      );
    } catch {
      return false;
    }
  }

  /** Takes this session's share and keeps it (`#release`); rejects where the lock cannot be requested. */
  async #takeShare(locks: SessionLocks): Promise<void> {
    await new Promise<void>((granted, refused) => {
      locks
        .request(SESSION_LOCK, { mode: "shared" }, () => {
          granted();
          return new Promise<void>((resolve) => {
            this.#release = () => {
              this.#release = null;
              resolve();
            };
          });
        })
        .catch(refused);
    });
  }

  /**
   * Runs `work` with no other session of the game open, and none able to start until it settles: never, for an import that
   * ends in a reload. Throws `OtherSessionsOpen`, with `work` not run, when the others do not go in time.
   */
  async whileAlone<T>(work: () => Promise<T>): Promise<T> {
    // Already reloading for another tab's import: nothing is begun that the reload would cut off.
    if (this.#leaving) return never();
    const locks = this.#d.locks;
    // Without its share this session is one whose locks did not work at the start.
    if (!locks || !this.#release) return this.#afterAnswers(work);
    let asked = false;
    try {
      return await locks.request(RESTORE_LOCK, { mode: "exclusive", ifAvailable: true }, async (lock) => {
        asked = true;
        // Another tab is importing; it is about to reload this one.
        if (!lock) throw new OtherSessionsOpen();
        return this.#alone(locks, work);
      });
    } catch (error) {
      if (asked) throw error;
      return this.#afterAnswers(work);
    }
  }

  /** With `RESTORE_LOCK` held: swaps this session's share for the whole lock, and back again if `work` fails. */
  async #alone<T>(locks: SessionLocks, work: () => Promise<T>): Promise<T> {
    const abort = new AbortController();
    const stop = this.#announce(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let begun = false;
    try {
      const tooLong = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          if (begun) return;
          abort.abort();
          reject(new OtherSessionsOpen());
        }, this.#times.aloneMs);
      });
      this.#release?.();
      const alone = locks.request(SESSION_LOCK, { mode: "exclusive", signal: abort.signal }, async () => {
        // Granted too late: the player was told that nothing was replaced.
        if (abort.signal.aborted) throw new OtherSessionsOpen();
        begun = true;
        clearTimeout(timer);
        return this.#begin(work);
      });
      return await Promise.race([alone, tooLong]);
    } catch (error) {
      if (begun) throw error;
      throw new OtherSessionsOpen();
    } finally {
      clearTimeout(timer);
      stop();
      // Still under `RESTORE_LOCK`, so no other import can come between. Not waited on for good: this tab must stay usable.
      await within(
        this.#takeShare(locks).catch(() => undefined),
        this.#times.queryMs,
        undefined,
      );
    }
  }

  /** Without locks: after every session that answered has come back from its reload. */
  async #afterAnswers<T>(work: () => Promise<T>): Promise<T> {
    this.#listen();
    if (!this.#channel) return work();
    this.#closing.clear();
    const stop = this.#announce(false);
    try {
      const from = performance.now();
      await pause(this.#times.answerMs);
      while (this.#closing.size > 0 && !this.#leaving) {
        if (performance.now() - from >= this.#times.aloneMs) throw new OtherSessionsOpen();
        await pause(this.#times.beatMs);
      }
      // Another tab began an import at the same moment, and goes first (`#heard`).
      if (this.#leaving) return await never();
      return await this.#begin(work);
    } finally {
      stop();
    }
  }

  #begin<T>(work: () => Promise<T>): Promise<T> {
    this.#restoring = { working: true };
    return work();
  }

  /** Says "restoring" now and again and again; the returned function stops it. */
  #announce(locked: boolean): () => void {
    this.#listen();
    this.#restoring = { working: false };
    const say = (): void =>
      this.#post({ type: "restoring", tab: this.#tab, working: this.#restoring?.working ?? false, locked });
    say();
    const beat = setInterval(say, this.#times.beatMs);
    return () => {
      clearInterval(beat);
      this.#restoring = null;
    };
  }

  #listen(): void {
    if (this.#channel) return;
    this.#channel = this.#d.open();
    if (this.#channel) this.#channel.onmessage = (event) => this.#heard(event.data);
  }

  #heard(message: SessionMessage): void {
    if (message.type === "closing") this.#closing.add(message.id);
    else if (message.type === "waiting") this.#closing.delete(message.id);
    else {
      this.#lastBeat = performance.now();
      const own = this.#restoring;
      if (own) {
        // Only where there are no locks: of two that began together the lower id goes first, or the one already at work.
        if (!own.working && (message.working || message.tab < this.#tab)) this.#leave();
      } else if (this.#open) void this.#leaveFor(message.locked);
      else if (this.#closedFor !== null) this.#post({ type: "waiting", id: this.#closedFor });
    }
  }

  /**
   * Leaves, unless the locks say that import is over: its last words can reach a session that started only after it ended,
   * which would reload once more for nothing.
   */
  async #leaveFor(locked: boolean): Promise<void> {
    const { locks } = this.#d;
    if (locked && locks && this.#release) {
      const state = await within(
        locks.query().catch(() => null),
        this.#times.queryMs,
        null,
      );
      if (state?.held && !state.held.some((lock) => lock.name === RESTORE_LOCK)) return;
      // This tab may have begun an import of its own meanwhile, which `RESTORE_LOCK` lets it only once the other is over.
      if (this.#restoring) return;
    }
    this.#leave();
  }

  /** Another tab is importing: this page goes. Its share of the lock goes with it, never before. */
  #leave(): void {
    if (this.#leaving) return;
    this.#leaving = true;
    const id = newId();
    this.#post({ type: "closing", id });
    const sealed = this.#d.seal();
    try {
      this.#d.marker?.setItem(CLOSED_FOR_RESTORE, id);
    } catch {
      // The lock alone holds the new page, then.
    }
    try {
      this.#d.reload();
    } catch {
      // This page stays, with its share: the import is refused, and this session goes on.
      sealed.release();
      this.#leaving = false;
    }
  }

  #takeMarker(): string | null {
    try {
      const id = this.#d.marker?.getItem(CLOSED_FOR_RESTORE) ?? null;
      if (id !== null) this.#d.marker?.removeItem(CLOSED_FOR_RESTORE);
      return id;
    } catch {
      return null;
    }
  }

  #post(message: SessionMessage): void {
    try {
      this.#channel?.postMessage(message);
    } catch {
      // A closed channel: the locks decide.
    }
  }
}

function browserLocks(): SessionLocks | null {
  const locks = (globalThis as { navigator?: { locks?: SessionLocks } }).navigator?.locks;
  return locks && typeof locks.request === "function" && typeof locks.query === "function" ? locks : null;
}

function browserChannel(): SessionChannel | null {
  try {
    return typeof BroadcastChannel === "undefined" ? null : (new BroadcastChannel(CHANNEL) as SessionChannel);
  } catch {
    return null;
  }
}

function tabStorage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** This page's session; `main.ts` starts it before anything else runs. */
export const sessionGate = new SessionGate({
  locks: browserLocks(),
  open: browserChannel,
  marker: tabStorage(),
  seal: () => sealSaveDataStorage(),
  reload: () => location.reload(),
});
