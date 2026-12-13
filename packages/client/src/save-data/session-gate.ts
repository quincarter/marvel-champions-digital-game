/**
 * The game's open tabs and windows ("sessions"), and an import in one of them (PR #1447 review). Every session holds copies
 * of settings, unlocks and games read before the import, and writes them back at any time, its workers into IndexedDB too.
 * So an import runs only while no session of this origin is open: not asked to be quiet, gone. That goes for the tab the
 * player presses Replace in as well: it reloads first, and the import is the first thing the new page does.
 *
 * Before that reload `askOthers` finds out whether the others can go at all: each says it is there, and one that holds a
 * lock and says nothing (a frozen tab) is the refusal, at once, with no tab reloaded.
 *
 * The apps have one window (`oneWindow`), so there the page that comes up after the reload is the only session there is. It
 * imports without locks, a count or a question, which is as well: iOS has Web Locks only from 15.4, and the app runs on
 * 15.0. An import that was cut off is finished by the next launch, as in a browser. All that follows is about browsers.
 *
 * Web Locks are the fence, and there is no import without them (every current browser has them; sync's link changes need
 * them too): where they are missing, refuse or never answer, it is `NoTabLocks`, before and after the reload alike, and
 * nothing is replaced. Messages cannot stand in for them: silence is not a page gone.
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
 * `start` must never strand the player (#871): nobody holding the lock, no wait; and a lock that does not come while
 * nothing says a restore is running is a broken API, or a slow one, and the game starts without a share, which it still
 * takes whenever it comes. Until then the locks do not count that session, so it and an import look for each other, each
 * having said first that it is there: the import notes that it has begun (`beginRestore`, kept on the device, or there is
 * no import) and then asks who is open, and is refused if a session without a share answers; the session, open to that
 * question from then on, starts only while no import has begun. However long one takes, or says nothing, that note stands
 * until it has ended. (Left over, the one place where silence still counts: a session without a share, its request refused
 * or not granted yet, that is frozen or too busy to answer for the whole of `answerMs`, while the same browser's locks work
 * for the import.)
 *
 * So nothing starts beside an import that is running, however long it takes: slow or hung, its writes may still come. The
 * way past it is to close or reload its tab, which the waiting one says. The browser then lets its locks go, and the next
 * page whose locks work finishes the import. A page whose locks do not cannot tell that the import's own is gone, so it
 * says that, and neither finishes the import nor starts the game.
 *
 * A tab still running a version of the game from before this file takes no lock and hears nothing. It is found by counting:
 * every page that has the game open (`open-tabs.ts`), against those that hold or wait for `SESSION_LOCK`. One too many is
 * the refusal, before the reload and again before the first write. Where the pages cannot be counted (a window without
 * service workers, a worker that does not come or answer) nobody knows, and that is `NoTabLocks` too.
 */
import { isNativeShell } from "../platform/platform.js";
import { openGamePages } from "./open-tabs.js";
import { begunRestore } from "./staged-restore.js";

/** Held shared by every session, exclusively by an import. */
export const SESSION_LOCK = "mc-session";
/** Held by the one page that is importing or waiting to. */
export const RESTORE_LOCK = "mc-session-restore";
const CHANNEL = "mc-session";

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
  /** The answer of a page that waits in `start` with locks that do not work: nothing open, and the locks do not count it. */
  | { readonly type: "waiting"; readonly ask: string; readonly tab: string }
  /** A page is importing, or waiting for the others to go. It holds `RESTORE_LOCK`. */
  | { readonly type: "restoring" };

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
  /** How long an import waits for the other sessions to be gone. */
  readonly aloneMs: number;
  /** How long a page that loads has, with no session open, to ask for its share: a new version's scripts may be slow. */
  readonly loadMs: number;
  /** How long other sessions have to answer. */
  readonly answerMs: number;
  /** The least a question waits, for a session without a share, which the locks do not count. */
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
  aloneMs: 10_000,
  loadMs: 30_000,
  answerMs: 1500,
  strayMs: 300,
  flushMs: 1000,
  reloadMs: 5000,
  reloadAgainMs: 60_000,
};

/**
 * What `start` shows while it waits: for another tab's import, this page's own, or one that has begun and not ended, where
 * nothing tells whether a page is still at it.
 */
export interface RestoreWait {
  /** `reload` is a button's: for this page's own import once it may be hung, or for locks that do not answer. */
  show(where: "here" | "elsewhere" | "unfinished", reload?: () => void): void;
  /** An import began and did not end. True: try again; false: start the game with what there is. */
  ask(): Promise<boolean>;
  hide(): void;
}

/** The import this page was loaded for, run by `start` before the session opens. */
export interface RestoreJob {
  /** Another page has done it by now. */
  readonly over: () => boolean;
  /**
   * Never rejects: it answers for its own failures. Before its first write, and once it has noted that it has begun, it
   * calls `alone`, which throws `OtherSessionsOpen` for a session the locks do not count.
   */
  readonly work: (alone: () => Promise<void>) => Promise<void>;
  /**
   * Another session would not go, or there are no locks to tell, so `work` did not run. With "other-tabs" no other import
   * begins before this is settled, and the game starts after it. With "no-locks" another may be running: the game starts
   * only if none has begun.
   */
  readonly refused: (why: "other-tabs" | "no-locks") => Promise<void>;
}

export interface SessionGateDeps {
  /** The shell has a single window (the native apps): this page is the only session, whatever `locks` and `gamePages` say. */
  readonly oneWindow: boolean;
  readonly locks: SessionLocks | null;
  readonly open: () => SessionChannel | null;
  /** Whether an import has begun on this device and not ended (`begunRestore`). */
  readonly begun: () => boolean;
  readonly reload: () => void;
  /** How many pages have the game open, this one included (`open-tabs.ts`); null where nothing tells. */
  readonly gamePages: () => Promise<number | null>;
  readonly times?: Partial<SessionTimes>;
}

/** Another session is still open and does not answer, or does not go. Nothing was replaced. */
export class OtherSessionsOpen extends Error {
  constructor() {
    super("The game is still open in another tab or window.");
  }
}

/** No Web Locks that work, or no way to count the open tabs: the page cannot tell that it is alone. Nothing was replaced. */
export class NoTabLocks extends Error {
  constructor() {
    super("This browser cannot tell whether the game is open in another tab.");
  }
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** `promise`'s value, or `late` if it takes longer than `ms`. */
export function within<T, L>(promise: Promise<T>, ms: number, late: L): Promise<T | L> {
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
  /** This page is importing, or waiting to. */
  #restoring = false;
  #lastBeat = Number.NEGATIVE_INFINITY;
  /** The question this page has out, and who answered it: each tab, and whether it has a share. */
  #asking: { readonly ask: string; readonly here: Map<string, boolean>; readonly waiting: Set<string> } | null = null;
  /** This page waits in `start` for an import to end, and its locks do not work: they do not count it, so it says so. */
  #uncounted = false;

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
   * Runs `job`, if there is one, then resolves once this session may open its stores: never while an import is known to be
   * running. Never rejects. Call it once, before anything else.
   */
  async start(wait: RestoreWait, job: RestoreJob | null = null): Promise<void> {
    if (this.#d.oneWindow) {
      if (job && !job.over()) {
        wait.show("here");
        await job.work(() => Promise.resolve());
      }
      return wait.hide();
    }
    this.#listen();
    const { locks } = this.#d;
    let answers = true;
    let refused = locks === null;
    if (job) {
      wait.show("here");
      answers = locks !== null && (await this.#look(locks)) !== null;
      await this.#restore(answers ? locks : null, job, wait);
    }
    if (locks) {
      const share = acquire(locks, SESSION_LOCK, "shared");
      // Whenever it comes, it is kept: locks that did not answer may only have been slow.
      void share.then(
        () => (this.#share = true),
        () => (refused = true),
      );
      if (answers) await this.#behind(share, locks, wait);
    }
    let looking = false;
    while (!this.#share && (this.#d.begun() || this.#heardRestoring())) {
      // Heard, it is surely running, its note perhaps not to be seen here yet (another process's `localStorage`).
      // A request that only waits its turn counts this page already, and where they answer at all it does: said as well, it
      // would pass for two pages, and hide one of an older version.
      if (refused || !locks) this.#uncounted = true;
      else if (!looking) {
        looking = true;
        void this.#look(locks).then((state) => {
          this.#uncounted = state === null;
          looking = false;
        });
      }
      wait.show(this.#heardRestoring() ? "elsewhere" : "unfinished", this.#d.reload);
      await pause(this.#times.beatMs);
    }
    // In one go with that last look: an import that begins after it finds this session by asking.
    this.#open = true;
    wait.hide();
  }

  #heardRestoring(): boolean {
    return performance.now() - this.#lastBeat < this.#times.quietMs;
  }

  /**
   * Waits for `lock` while an import is what keeps it: "got" with it, "refused" where it cannot be requested, "broken" where
   * nothing explains the wait.
   */
  async #behind(
    lock: Promise<() => void>,
    locks: SessionLocks,
    wait: RestoreWait,
  ): Promise<"got" | "refused" | "broken"> {
    const settled = lock.then(
      () => "got" as const,
      () => "refused" as const,
    );
    const soon = await within(settled, this.#times.graceMs, null);
    if (soon !== null) return soon;
    let unexplained = 0;
    for (;;) {
      let running = this.#heardRestoring();
      if (!running) {
        const state = await this.#look(locks);
        if (state === null) return "broken";
        // They work, so this lock really is held, though not seen by whom.
        if (state === "busy") running = true;
        else {
          const { held = [], pending = [] } = state;
          // An import holds `RESTORE_LOCK` from first to last. A request for it that is only pending may be this page's own.
          running =
            held.some((one) => one.name === RESTORE_LOCK) ||
            [...held, ...pending].some((one) => one.name === SESSION_LOCK && one.mode === "exclusive");
        }
      }
      if (running) {
        unexplained = 0;
        wait.show("elsewhere");
      } else if (++unexplained > 1) {
        // Twice nothing in the way of the lock, and still no lock: the API does not work here.
        return "broken";
      }
      const got = await within(settled, this.#times.lookMs, null);
      if (got !== null) return got;
    }
  }

  /**
   * The locks as they are; null from an API that does not work, which is one that does not grant a lock nobody else can
   * hold; or "busy" where it does, and only this answer does not come. A slow answer is never taken for no import.
   */
  async #look(locks: SessionLocks): Promise<LockState | "busy" | null> {
    const giveUp = new AbortController();
    const granted = new Promise<boolean>((resolve) => {
      locks
        .request(`${SESSION_LOCK}-${newId()}`, { signal: giveUp.signal }, async () => resolve(true))
        .catch(() => resolve(false));
    });
    const [works, state] = await Promise.all([
      within(granted, this.#times.queryMs, false),
      within(
        locks.query().catch(() => null),
        this.#times.queryMs,
        null,
      ),
    ]);
    giveUp.abort();
    return works ? (state ?? "busy") : null;
  }

  /**
   * Before this page reloads to restore: whether it can be the only one. Throws `NoTabLocks` where nothing would tell, and
   * `OtherSessionsOpen` where another session does not answer, or has no share; none has been touched.
   */
  async askOthers(): Promise<void> {
    if (this.#d.oneWindow) return;
    // Already reloading for another tab's import: nothing is begun that the reload would cut off.
    await this.#staying();
    const { locks } = this.#d;
    if (!locks) throw new NoTabLocks();
    const others = async (): Promise<number | null> => {
      const state = await this.#look(locks);
      if (state === null) throw new NoTabLocks();
      // Not to be counted now. The import itself waits for the lock, whoever holds it.
      if (state === "busy") return null;
      const shares = (state.held ?? []).filter((one) => one.name === SESSION_LOCK && one.mode === "shared").length;
      return shares - (this.#share ? 1 : 0);
    };
    let expected: number | null = null;
    const here = await this.#ask(async () => (expected = await others()));
    const answered = [...here.values()].filter((share) => share).length;
    // A tab closed since the first count no longer has to answer.
    if (expected !== null && answered < expected) expected = await others();
    await this.#staying();
    if ((expected !== null && answered < expected) || [...here.values()].includes(false)) throw new OtherSessionsOpen();
    const older = await this.#olderTab(locks, this.#times.answerMs);
    if (older === "unsure") throw new NoTabLocks();
    if (older) throw new OtherSessionsOpen();
    await this.#staying();
  }

  /**
   * Whether a page has the game open that neither holds nor wants `SESSION_LOCK`, for all of `ms`: one that is loading asks
   * for it in a moment, and one that is closing is gone in one. "unsure": the pages, or who holds the locks, were not to be
   * had, and never is that taken for no such page.
   */
  async #olderTab(locks: SessionLocks, ms: number): Promise<boolean | "unsure"> {
    const until = performance.now() + ms;
    let found: boolean | "unsure" = false;
    // Twice at least: the question alone may take all of `ms`, and a page that was only loading is known by then.
    for (let round = 1; ; round++) {
      // Before and after, and the fewer of the two: a page that comes up, or goes, meanwhile is not to stand in for another.
      const before = await this.#known(locks);
      const pages = await this.#d.gamePages();
      const after = await this.#known(locks);
      // One too many, once seen, is not forgotten for an answer that did not come.
      if (pages === null || before === null || after === null) found ||= "unsure";
      else {
        const known = Math.min(before, after);
        if (pages <= known) return false;
        let uncounted = 0;
        const here = await this.#ask(
          async () => null,
          (tabs) => (uncounted = tabs),
        );
        // A session without a share, come up since the caller asked: not an older tab, and as little to be written beside.
        if ([...here.values()].includes(false)) return true;
        if (pages <= known + uncounted) return false;
        found = true;
      }
      if (round > 1 && performance.now() >= until) return found;
      await pause(this.#times.beatMs);
    }
  }

  /** How many pages the locks know of, or null where they do not say now. */
  async #known(locks: SessionLocks): Promise<number | null> {
    const state = await this.#look(locks);
    if (state === null || state === "busy") return null;
    const { held = [], pending = [] } = state;
    // One each: a page waiting to import asks for no session lock before it is its turn.
    return (
      [...held, ...pending].filter((one) => one.name === SESSION_LOCK).length +
      pending.filter((one) => one.name === RESTORE_LOCK).length
    );
  }

  /**
   * Who is open: each tab that answers, and whether it has a share. It waits for `count` of them, or as long as it may. A
   * pause that took far too long was this page frozen, not the others silent: it does not count, and a few more follow for
   * the answers that came meanwhile. Two in a row are a hidden tab's timers, and answers do come in between those.
   */
  async #ask(
    count: () => Promise<number | null>,
    waiting: (tabs: number) => void = () => undefined,
  ): Promise<ReadonlyMap<string, boolean>> {
    this.#listen();
    const asking = { ask: newId(), here: new Map<string, boolean>(), waiting: new Set<string>() };
    this.#asking = asking;
    this.#post({ type: "who", ask: asking.ask });
    const { strayMs, answerMs } = this.#times;
    try {
      const expected = await count();
      let waited = 0;
      let owed = 0;
      for (let long = 0; long < 2 && (waited < answerMs || owed > 0);) {
        const answered = [...asking.here.values()].filter((share) => share).length;
        if (expected !== null && waited >= strayMs && answered >= expected) break;
        const from = performance.now();
        await pause(Math.min(50, strayMs));
        const took = performance.now() - from;
        if (took < answerMs) {
          waited += took;
          owed--;
          long = 0;
        } else {
          owed = 5;
          long++;
        }
      }
    } finally {
      this.#asking = null;
    }
    waiting(asking.waiting.size);
    return asking.here;
  }

  /** Never resolves in a page that is on its way out; at once, or once its reload has come to nothing, in one that stays. */
  async #staying(): Promise<void> {
    while (this.#leaving) await pause(this.#times.beatMs);
  }

  /**
   * Runs `job` with no session open anywhere, or has it refused. `locks` null: they do not work here. What comes of it is
   * settled, the player's word included, before another import may begin: it may be the same one, with the same file.
   */
  async #restore(locks: SessionLocks | null, job: RestoreJob, wait: RestoreWait): Promise<void> {
    if (!locks) return job.refused("no-locks");
    const giveUp = new AbortController();
    const turn = acquire(locks, RESTORE_LOCK, "exclusive", giveUp.signal);
    if ((await this.#behind(turn, locks, wait)) !== "got") {
      giveUp.abort();
      // Granted as it was given up: let go again.
      void turn.then(
        (release) => release(),
        () => undefined,
      );
      return job.refused("no-locks");
    }
    const done = await turn;
    try {
      wait.show("here");
      await this.#alone(locks, job);
    } catch {
      await job.refused("other-tabs");
    } finally {
      done();
    }
  }

  /** Sees the open sessions off, takes the whole session lock and runs the work. This page holds `RESTORE_LOCK`. */
  async #alone(locks: SessionLocks, job: RestoreJob): Promise<void> {
    if (job.over()) return;
    const stop = this.#announce();
    let release: (() => void) | null = null;
    try {
      release = await this.#whole(locks);
      await job.work(async () => {
        // Those with a share are gone: nobody should answer, so it listens as long as it may.
        if ((await this.#ask(async () => null)).size > 0) throw new OtherSessionsOpen();
        // And nobody is left who cannot.
        const older = await this.#olderTab(locks, this.#times.loadMs);
        if (older === "unsure") throw new NoTabLocks();
        if (older) throw new OtherSessionsOpen();
      });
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

  /** Says "restoring" now and again and again; the returned function stops it. */
  #announce(): () => void {
    this.#restoring = true;
    const say = (): void => this.#post({ type: "restoring" });
    say();
    const beat = setInterval(say, this.#times.beatMs);
    return () => {
      clearInterval(beat);
      this.#restoring = false;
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
        } else if (this.#uncounted) this.#post({ type: "waiting", ask: message.ask, tab: this.#tab });
        return;
      case "waiting":
        if (message.ask === this.#asking?.ask) this.#asking.waiting.add(message.tab);
        return;
      case "here":
        if (message.ask === this.#asking?.ask) this.#asking.here.set(message.tab, message.share);
        return;
      case "restoring":
        this.#lastBeat = performance.now();
        if (this.#open && !this.#restoring) void this.#leaveFor();
    }
  }

  /**
   * Leaves, unless the locks say that import is over: its last words can reach a session that started only after it ended,
   * or one that was frozen all through it, and the reload would be for nothing.
   */
  async #leaveFor(): Promise<void> {
    const { locks } = this.#d;
    if (locks && this.#share) {
      const state = await this.#look(locks);
      if (state && state !== "busy" && state.held && !state.held.some((lock) => lock.name === RESTORE_LOCK)) return;
    }
    await this.#leave();
  }

  /**
   * Another tab is importing: this page goes, once its queued writes have landed (it still has its share, so nothing has
   * been replaced under them). The next one waits in `start`.
   */
  async #leave(): Promise<void> {
    if (this.#leaving || performance.now() - this.#reloadedAt < this.#times.reloadAgainMs) return;
    this.#leaving = true;
    await this.flushed();
    this.#reloadedAt = performance.now();
    try {
      this.#d.reload();
      await pause(this.#times.reloadMs);
    } catch {
      // As for one that does nothing:
    }
    // Still here: this session goes on, with its share, and the import is refused.
    this.#leaving = false;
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

/** This page's session; `session-start.ts` starts it before anything else runs. */
export const sessionGate = new SessionGate({
  oneWindow: isNativeShell(),
  locks: browserLocks(),
  open: browserChannel,
  begun: () => begunRestore() !== null,
  reload: () => location.reload(),
  gamePages: openGamePages,
});
