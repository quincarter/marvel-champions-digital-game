/**
 * The game's open tabs and windows ("sessions"), and an import in one of them (PR #1447 review). Every session holds copies
 * of settings, unlocks and games read before the import, and writes them back at any time, its workers into IndexedDB too.
 * So an import runs only while no session of this origin is open: not asked to be quiet, gone. That goes for the tab the
 * player presses Replace in as well: it reloads first, and the import is the first thing the new page does.
 *
 * Before that reload `askOthers` finds out whether the others can go at all: each says it is there, and one that holds a
 * lock and says nothing (a frozen tab) is the refusal, at once, with no tab reloaded.
 *
 * With Web Locks (every current browser, and the webviews the apps ship in):
 *  - Every session holds `SESSION_LOCK` shared from before it opens a store or worker (`start`) until its page is gone.
 *  - The importing page, which has opened nothing and so holds no share, takes `RESTORE_LOCK`, so imports go one at a
 *    time; says "restoring" over and over, at which every open session lets its queued writes land and reloads; and asks
 *    for `SESSION_LOCK` exclusively. The grant says no session's page is left, whatever messages were lost. (A worker ends
 *    with its page, though no specification says to the instant; IndexedDB puts whatever it had begun before the import's
 *    own transactions.) It lets both locks go when it is done, or goes away.
 *  - A session starting meanwhile waits in `start`, having opened nothing, behind the exclusive request.
 *  - A session that does not go keeps its share, so the grant never comes: `OtherSessionsOpen` after `aloneMs`.
 * No page waits for a lock while it holds one the others need, so two imports at once cannot deadlock: they follow each
 * other, whole, and the last one stands. Sync's `LINK_LOCK` is not part of this: nothing that takes it is running.
 *
 * Without Web Locks (or where requests fail, or a session that has none turned up: `loose`) the messages are all there is:
 * a session that hears "restoring" answers "closing", reloads, and answers "waiting" from its new page, which holds its
 * start until the messages stop. The import waits for every "closing" to come back as "waiting". Guaranteed there: a
 * session that answers is gone before anything is replaced. NOT guaranteed: one too frozen to answer within `answerMs`, and
 * one opened during the import, which starts and is only then told to reload. Without `BroadcastChannel` too, nothing is
 * known of other sessions and the import just runs.
 *
 * Never covered: a tab still running a version of the game from before this file, which takes no lock and hears nothing.
 *
 * `start` must never strand the player (#871): nobody holding the lock, no wait; a lock that does not come while nothing
 * says a restore is running is a broken API, and the game starts without it; and where one seems to be running but no word
 * comes from it for `silentMs`, or it has gone on for `longMs`, the player may start anyway.
 */

/** Held shared by every session, exclusively by an import. */
export const SESSION_LOCK = "mc-session";
/** Held by the one page that is importing or waiting to. */
export const RESTORE_LOCK = "mc-session-restore";
const CHANNEL = "mc-session";
/** In `sessionStorage`: this tab reloaded for an import in another (its id in the answers), and may have to wait it out. */
export const CLOSED_FOR_RESTORE = "mcrestore.closed-for";

/** The part of the Web Locks API used here. */
export interface SessionLocks {
  request<T>(
    name: string,
    options: { readonly mode?: "shared" | "exclusive"; readonly signal?: AbortSignal },
    callback: (lock: unknown) => Promise<T>,
  ): Promise<T>;
  query(): Promise<{
    readonly held?: readonly { readonly name?: string; readonly mode?: string }[];
    readonly pending?: readonly { readonly name?: string; readonly mode?: string }[];
  }>;
}

type LockState = Awaited<ReturnType<SessionLocks["query"]>>;

export type SessionMessage =
  /** A page about to restore asks who is open; each session answers "here" to that `ask`, with whether it has a share. */
  | { readonly type: "who"; readonly ask: string }
  | { readonly type: "here"; readonly ask: string; readonly tab: string; readonly share: boolean }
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
  /** How long `query` may take to answer; a Locks API that takes longer is not used. */
  readonly queryMs: number;
  /** Between two "restoring" messages. */
  readonly beatMs: number;
  /** No "restoring" for this long: it is over (a hidden tab's timers run once a second). */
  readonly quietMs: number;
  /** No "restoring" for this long though the locks say so: offer to start anyway. Past a hidden tab's once a minute. */
  readonly silentMs: number;
  /** Waiting this long in all, word from the other tab or not: offer to start anyway. */
  readonly longMs: number;
  /** How long an import waits for the other sessions to be gone. */
  readonly aloneMs: number;
  /** How long other sessions have to answer. */
  readonly answerMs: number;
  /** The least `askOthers` listens, for a session without a share, which the locks do not count. */
  readonly strayMs: number;
  /** How long a leaving page waits for its queued writes. */
  readonly flushMs: number;
  /** A page still here this long after its reload may not be going: it goes on as before. */
  readonly reloadMs: number;
  /** But it asks for no other for this long, which would only begin a slow one again. */
  readonly reloadAgainMs: number;
}

export const SESSION_TIMES: SessionTimes = {
  graceMs: 250,
  lookMs: 1000,
  queryMs: 2000,
  beatMs: 400,
  quietMs: 2500,
  silentMs: 90_000,
  longMs: 180_000,
  aloneMs: 10_000,
  answerMs: 1500,
  strayMs: 300,
  flushMs: 1000,
  reloadMs: 5000,
  reloadAgainMs: 60_000,
};

/** What `start` shows while it waits: for another tab's import, or this page's own. */
export interface RestoreWait {
  /** `press` is the button's, where there is one: start the game regardless ("elsewhere"), or reload ("here"). */
  show(where: "here" | "elsewhere", press: (() => void) | null): void;
  /** An import began and did not end. True: try again; false: start the game with what there is. */
  ask(): Promise<boolean>;
  hide(): void;
}

/** The import this page was loaded for, run by `start` before the session opens. */
export interface RestoreJob {
  /** A session without a share was open (`askOthers`): its answers count beside the locks. */
  readonly loose: boolean;
  /** Another page has done it by now. */
  readonly over: () => boolean;
  /** Never rejects: it answers for its own failures. */
  readonly work: () => Promise<void>;
  /** Another session would not go, so `work` did not run. The game starts after this. */
  readonly refused: () => Promise<void>;
}

export interface SessionGateDeps {
  readonly locks: SessionLocks | null;
  readonly open: () => SessionChannel | null;
  readonly marker: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  readonly reload: () => void;
  readonly times?: Partial<SessionTimes>;
}

/** Another session is still open and does not answer, or does not go. Nothing was replaced. */
export class OtherSessionsOpen extends Error {
  constructor() {
    super("The game is still open in another tab or window.");
  }
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** `promise`'s value, or `late` if it takes longer than `ms`. */
function within<T, L>(promise: Promise<T>, ms: number, late: L): Promise<T | L> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(late), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Holds the lock until the returned function is called; rejects where it cannot be requested, or `signal` gave it up. */
function acquire(
  locks: SessionLocks,
  name: string,
  mode: "shared" | "exclusive",
  signal?: AbortSignal,
): Promise<() => void> {
  return new Promise((granted, refused) => {
    locks
      .request(name, { mode, ...(signal ? { signal } : {}) }, () => new Promise<void>((release) => granted(release)))
      .catch(refused);
  });
}

interface Skip {
  readonly press: () => void;
  readonly pressed: Promise<"skipped">;
}

export class SessionGate {
  readonly #d: SessionGateDeps;
  readonly #times: SessionTimes;
  readonly #tab = newId();
  #channel: SessionChannel | null = null;
  /** This session holds its share of the lock, for as long as the page lives. */
  #share = false;
  /** The session has started: it has stores open, so a restore elsewhere means it must go. */
  #open = false;
  #leaving = false;
  #reloadedAt = Number.NEGATIVE_INFINITY;
  #flush: () => Promise<unknown> = () => Promise.resolve();
  /** This page's own import: null, or whether its work has begun. */
  #restoring: { working: boolean } | null = null;
  #lastBeat = Number.NEGATIVE_INFINITY;
  /** Without locks: when another import, which goes before this page's, was last heard of. */
  #yielded = Number.NEGATIVE_INFINITY;
  /** This tab's id in its answers, while it waits out the import it reloaded for. */
  #closedFor: string | null = null;
  /** The answers an import without locks still waits for. */
  readonly #closing = new Set<string>();
  /** The question this page has out, and who answered it: each tab, and whether it has a share. */
  #asking: { readonly ask: string; readonly here: Map<string, boolean> } | null = null;

  constructor(deps: SessionGateDeps) {
    this.#d = deps;
    this.#times = { ...SESSION_TIMES, ...deps.times };
  }

  /** What this page waits for (up to `flushMs`) before it reloads for another tab's import: its writes still queued. */
  beforeLeaving(flush: () => Promise<unknown>): void {
    this.#flush = flush;
  }

  /** Waits for this page's queued writes, as leaving does. Never rejects. */
  async flushed(): Promise<void> {
    await within(
      Promise.resolve()
        .then(() => this.#flush())
        .catch(() => undefined),
      this.#times.flushMs,
      undefined,
    );
  }

  /**
   * Runs `job`, if there is one, then resolves once this session may open its stores: true where that is because the player
   * would not wait. Never rejects. Call it once, before anything else.
   */
  async start(wait: RestoreWait, job: RestoreJob | null = null): Promise<boolean> {
    this.#listen();
    const closed = this.#takeMarker();
    this.#closedFor = closed?.id ?? null;
    let press!: () => void;
    let skipped = false;
    const pressed = new Promise<"skipped">((resolve) => {
      press = () => {
        skipped = true;
        resolve("skipped");
      };
    });
    const skip: Skip = { press, pressed };
    // A Locks API that answers nothing is found out once, here or in the first wait, and not used again.
    let locks = this.#d.locks;
    if (job) {
      wait.show("here", null);
      try {
        if (locks && (await this.#look(locks)) === null) locks = null;
        await this.#restore(locks, job, wait, skip);
      } catch {
        await job.refused();
      }
    }
    if (locks) {
      const share = acquire(locks, SESSION_LOCK, "shared");
      // Whenever it comes, it is kept.
      void share.then(
        () => (this.#share = true),
        () => undefined,
      );
      await this.#behind(share, locks, wait, skip);
    }
    // Reloaded for an import that has only messages: they say when it is over, share or no share.
    if (this.#closedFor !== null && (closed?.loose || !this.#share)) {
      const from = performance.now();
      this.#post({ type: "waiting", id: this.#closedFor });
      while (performance.now() - Math.max(from, this.#lastBeat) < this.#times.quietMs) {
        wait.show("elsewhere", performance.now() - from >= this.#times.longMs ? skip.press : null);
        if ((await within(skip.pressed, this.#times.beatMs, null)) !== null) break;
      }
    }
    this.#closedFor = null;
    this.#open = true;
    wait.hide();
    return skipped;
  }

  /**
   * Waits for `lock` while an import is what keeps it: "got" with it, "refused" where it cannot be requested, "broken" where
   * nothing explains the wait, "skipped" by the player.
   */
  async #behind(
    lock: Promise<() => void>,
    locks: SessionLocks,
    wait: RestoreWait,
    skip: Skip,
  ): Promise<"got" | "refused" | "broken" | "skipped"> {
    const settled = lock.then(
      () => "got" as const,
      () => "refused" as const,
    );
    const soon = await within(settled, this.#times.graceMs, null);
    if (soon !== null) return soon;
    const from = performance.now();
    let unexplained = 0;
    for (;;) {
      const now = performance.now();
      let running = now - this.#lastBeat < this.#times.quietMs;
      if (!running) {
        const state = await this.#look(locks);
        if (state === null) return "broken";
        const { held = [], pending = [] } = state;
        // An import holds `RESTORE_LOCK` from first to last. A request for it that is only pending may be this page's own.
        running =
          held.some((one) => one.name === RESTORE_LOCK) ||
          [...held, ...pending].some((one) => one.name === SESSION_LOCK && one.mode === "exclusive");
      }
      if (running) {
        unexplained = 0;
        const stuck = now - Math.max(from, this.#lastBeat) >= this.#times.silentMs || now - from >= this.#times.longMs;
        wait.show("elsewhere", stuck ? skip.press : null);
      } else if (++unexplained > 1) {
        // Twice nothing in the way of the lock, and still no lock: the API does not work here.
        return "broken";
      }
      const got = await within(Promise.race([settled, skip.pressed]), this.#times.lookMs, null);
      if (got !== null) return got;
    }
  }

  /** The locks as they are, or null from an API that does not answer. */
  async #look(locks: SessionLocks): Promise<LockState | null> {
    try {
      return await within(locks.query(), this.#times.queryMs, null);
    } catch {
      return null;
    }
  }

  /**
   * Before this page reloads to restore: whether every other open session can be asked to go. Throws `OtherSessionsOpen`
   * where one does not answer; none has been touched. `loose`: the answers will be needed beside the locks.
   */
  async askOthers(): Promise<{ readonly loose: boolean }> {
    // Already reloading for another tab's import: nothing is begun that the reload would cut off.
    await this.#staying();
    this.#listen();
    const asking = { ask: newId(), here: new Map<string, boolean>() };
    this.#asking = asking;
    const answered = (): number => [...asking.here.values()].filter((share) => share).length;
    const others = async (): Promise<number | null> => {
      const state = this.#d.locks && (await this.#look(this.#d.locks));
      if (!state) return null;
      const shares = (state.held ?? []).filter((one) => one.name === SESSION_LOCK && one.mode === "shared").length;
      return shares - (this.#share ? 1 : 0);
    };
    this.#post({ type: "who", ask: asking.ask });
    const from = performance.now();
    let expected = await others();
    while (performance.now() - from < this.#times.answerMs) {
      if (expected !== null && performance.now() - from >= this.#times.strayMs && answered() >= expected) break;
      await pause(Math.min(50, this.#times.strayMs));
    }
    // A tab closed since the first count no longer has to answer.
    if (expected !== null && answered() < expected) expected = await others();
    this.#asking = null;
    await this.#staying();
    if (expected !== null && answered() < expected) throw new OtherSessionsOpen();
    return { loose: expected === null || [...asking.here.values()].some((share) => !share) };
  }

  /** Never resolves in a page that is on its way out; at once, or once its reload has come to nothing, in one that stays. */
  async #staying(): Promise<void> {
    while (this.#leaving) await pause(this.#times.beatMs);
  }

  /** Runs `job` with no session open anywhere. `locks` null: they do not work here. */
  async #restore(locks: SessionLocks | null, job: RestoreJob, wait: RestoreWait, skip: Skip): Promise<void> {
    if (!locks) return this.#alone(null, job, wait);
    const giveUp = new AbortController();
    const turn = acquire(locks, RESTORE_LOCK, "exclusive", giveUp.signal);
    const got = await this.#behind(turn, locks, wait, skip);
    if (got === "got") {
      const done = await turn;
      try {
        wait.show("here", null);
        return await this.#alone(locks, job, wait);
      } finally {
        done();
      }
    }
    giveUp.abort();
    // Granted as it was given up: let go again.
    void turn.then(
      (release) => release(),
      () => undefined,
    );
    if (got === "skipped") throw new OtherSessionsOpen();
    return this.#alone(null, job, wait);
  }

  /** Sees the open sessions off and runs the work. With `locks` it holds `RESTORE_LOCK`, and takes the whole session lock. */
  async #alone(locks: SessionLocks | null, job: RestoreJob, wait: RestoreWait): Promise<void> {
    if (job.over()) return;
    const stop = this.#announce(locks !== null);
    let release: (() => void) | null = null;
    try {
      if (locks) release = await this.#whole(locks);
      if (!locks || job.loose) await this.#answers(wait);
      this.#restoring = { working: true };
      await job.work();
    } finally {
      stop();
      release?.();
    }
  }

  /** The session lock, exclusively: no session's page is left. `OtherSessionsOpen` where one stays. */
  async #whole(locks: SessionLocks): Promise<() => void> {
    const giveUp = new AbortController();
    const lock = acquire(locks, SESSION_LOCK, "exclusive", giveUp.signal);
    const release = await within(lock, this.#times.aloneMs, null).catch(() => null);
    if (release) return release;
    giveUp.abort();
    void lock.then(
      (late) => late(),
      () => undefined,
    );
    throw new OtherSessionsOpen();
  }

  /** Without locks: every session that says "closing" has come back from its reload, and no other import is under way. */
  async #answers(wait: RestoreWait): Promise<void> {
    if (!this.#channel) return;
    let from = performance.now();
    await pause(this.#times.answerMs);
    for (;;) {
      const yielding = performance.now() - this.#yielded < this.#times.quietMs;
      if (!yielding && this.#closing.size === 0) break;
      if (yielding) from = performance.now();
      else if (performance.now() - from >= this.#times.aloneMs) throw new OtherSessionsOpen();
      wait.show(yielding ? "elsewhere" : "here", null);
      await pause(this.#times.beatMs);
    }
    wait.show("here", null);
  }

  /** Says "restoring" now and again and again; the returned function stops it. */
  #announce(locked: boolean): () => void {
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
    switch (message.type) {
      case "who":
        // Not a page still starting: it has nothing open, and its lock request waits its turn.
        if (this.#open || this.#share) {
          this.#post({ type: "here", ask: message.ask, tab: this.#tab, share: this.#share });
        }
        return;
      case "here":
        if (message.ask === this.#asking?.ask) this.#asking.here.set(message.tab, message.share);
        return;
      case "closing":
        this.#closing.add(message.id);
        return;
      case "waiting":
        this.#closing.delete(message.id);
        return;
      case "restoring":
        return this.#restoringElsewhere(message);
    }
  }

  #restoringElsewhere(message: Extract<SessionMessage, { type: "restoring" }>): void {
    this.#lastBeat = performance.now();
    const own = this.#restoring;
    if (own) {
      // Two imports with only messages between them: the one at work goes first, else the lower id.
      if (!own.working && (message.working || message.tab < this.#tab)) this.#yielded = this.#lastBeat;
    } else if (this.#open) void this.#leaveFor(message.locked);
    else if (this.#closedFor !== null) this.#post({ type: "waiting", id: this.#closedFor });
  }

  /**
   * Leaves, unless the locks say that import is over: its last words can reach a session that started only after it ended,
   * or one that was frozen all through it, and the reload would be for nothing.
   */
  async #leaveFor(locked: boolean): Promise<void> {
    const { locks } = this.#d;
    if (locked && locks && this.#share) {
      const state = await this.#look(locks);
      if (state?.held && !state.held.some((lock) => lock.name === RESTORE_LOCK)) return;
    }
    await this.#leave(!locked || !this.#share);
  }

  /**
   * Another tab is importing: this page goes, once its queued writes have landed (it still has its share, so nothing has
   * been replaced under them). `loose`: the new page has the messages to wait for, not only the lock.
   */
  async #leave(loose: boolean): Promise<void> {
    if (this.#leaving || performance.now() - this.#reloadedAt < this.#times.reloadAgainMs) return;
    this.#leaving = true;
    const id = newId();
    this.#post({ type: "closing", id });
    await this.flushed();
    try {
      this.#d.marker?.setItem(CLOSED_FOR_RESTORE, JSON.stringify({ id, loose }));
    } catch {
      // The lock alone holds the new page, then.
    }
    this.#reloadedAt = performance.now();
    try {
      this.#d.reload();
      await pause(this.#times.reloadMs);
    } catch {
      // As for one that does nothing:
    }
    // Still here: this session goes on, with its share, and the import is refused. The marker is for a reload still to come.
    this.#leaving = false;
  }

  #takeMarker(): { readonly id: string; readonly loose: boolean } | null {
    try {
      const raw = this.#d.marker?.getItem(CLOSED_FOR_RESTORE) ?? null;
      if (raw === null) return null;
      this.#d.marker?.removeItem(CLOSED_FOR_RESTORE);
      return JSON.parse(raw) as { id: string; loose: boolean };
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

/** This page's session; `session-start.ts` starts it before anything else runs. */
export const sessionGate = new SessionGate({
  locks: browserLocks(),
  open: browserChannel,
  marker: tabStorage(),
  reload: () => location.reload(),
});
