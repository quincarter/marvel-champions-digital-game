import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test, vi } from "vitest";
import type { SaveMeta } from "../engine/game-storage.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";
import { leaveRestoreFailure, takeRestoreFailure } from "./pending-mods.js";
import { requestRestore } from "./restore-request.js";
import { exportSaveData, importSaveData, type KeyValueStorage } from "./save-data.js";
import type { SaveFile } from "./save-file.js";
import {
  CLOSED_FOR_RESTORE,
  OtherSessionsOpen,
  RESTORE_LOCK,
  SESSION_LOCK,
  SessionGate,
  type SessionChannel,
  type SessionLocks,
  type SessionMessage,
  type SessionTimes,
} from "./session-gate.js";
import { RESTORE_TRIES, startSession } from "./session-start.js";
import {
  begunRestore,
  clearStagedMark,
  dropStagedFile,
  setStagedMark,
  STAGED_MS,
  stagedFile,
  stagedMark,
  stageFile,
  type MarkStorage,
} from "./staged-restore.js";

type Mode = "shared" | "exclusive";
interface Claim {
  readonly page: Page;
  readonly name: string;
  readonly mode: Mode;
  readonly grant: () => void;
}

/**
 * One browser: its storage, its locks (shared and exclusive, first come first served, as Web Locks grants them) and its
 * channel. A page that is gone loses its locks and its requests, hears nothing and, as `Page.write` has it, writes nothing.
 */
class Browser {
  readonly indexedDB = new IDBFactory();
  readonly entries = new Map<string, string>();
  readonly pages = new Set<Page>();
  #held: Claim[] = [];
  #queue: Claim[] = [];

  locksOf(page: Page): SessionLocks {
    return {
      request: (name, options, callback) =>
        new Promise((resolve, reject) => {
          const mode = options.mode ?? "exclusive";
          const claim: Claim = {
            page,
            name,
            mode,
            grant: () => {
              this.#held.push(claim);
              // A page that is gone answers no one: its lock went with it.
              void Promise.resolve()
                .then(() => callback({ name, mode }))
                .finally(() => this.#drop(claim))
                .then(resolve, reject);
            },
          };
          options.signal?.addEventListener("abort", () => {
            if (!this.#queue.includes(claim)) return;
            this.#queue = this.#queue.filter((one) => one !== claim);
            reject(new DOMException("aborted", "AbortError"));
            this.#serve();
          });
          this.#queue.push(claim);
          this.#serve();
        }),
      query: async () => ({
        held: this.#held.map(({ name, mode }) => ({ name, mode })),
        pending: this.#queue.map(({ name, mode }) => ({ name, mode })),
      }),
    };
  }

  #grantable(claim: Claim, ahead: readonly Claim[]): boolean {
    const clash = (one: Claim): boolean =>
      one.name === claim.name && (one.mode === "exclusive" || claim.mode === "exclusive");
    return !this.#held.some(clash) && !ahead.some((one) => one.name === claim.name);
  }

  #serve(): void {
    for (const claim of [...this.#queue]) {
      const ahead = this.#queue.slice(0, this.#queue.indexOf(claim));
      if (!this.#grantable(claim, ahead)) continue;
      this.#queue = this.#queue.filter((one) => one !== claim);
      claim.grant();
    }
  }

  #drop(claim: Claim): void {
    this.#held = this.#held.filter((one) => one !== claim);
    this.#serve();
  }

  close(page: Page): void {
    this.pages.delete(page);
    this.#queue = this.#queue.filter((one) => one.page !== page);
    this.#held = this.#held.filter((one) => one.page !== page);
    this.#serve();
  }

  holders(name: string): number {
    return this.#held.filter((one) => one.name === name).length;
  }
}

/** The browser's `localStorage`, or a tab's `sessionStorage`. */
function storageOf(entries: Map<string, string>): KeyValueStorage {
  return {
    get length() {
      return entries.size;
    },
    key: (index) => [...entries.keys()][index] ?? null,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
    removeItem: (key) => void entries.delete(key),
  };
}

const TIMES: SessionTimes = {
  graceMs: 10,
  lookMs: 10,
  queryMs: 50,
  beatMs: 10,
  quietMs: 80,
  aloneMs: 300,
  answerMs: 80,
  strayMs: 60,
  flushMs: 60,
  reloadMs: 100,
  reloadAgainMs: 5000,
};
/** How long a page that reloads is still there, its worker at work, before its document is gone. */
const UNLOAD_MS = 25;

type LocksKind = "working" | "none" | "refusing" | "silent";
interface PageOptions {
  readonly locks?: LocksKind;
  readonly channel?: boolean;
  readonly times?: Partial<SessionTimes>;
  /** `location.reload()` does nothing. */
  readonly deadReload?: boolean;
  /** How long a reload takes to come, instead of `UNLOAD_MS`. */
  readonly unloadMs?: number;
  readonly hungMs?: number;
  /** The Locks API grants as ever, but never answers `query`. */
  readonly mute?: boolean;
  /** Where this tab looks for a staged file, instead of the browser's own databases. */
  readonly stagedIn?: IDBFactory;
}

/** What a tab keeps over its reloads: its options, its `sessionStorage` and what its imports do. */
interface Tab {
  readonly options: PageOptions;
  readonly session: KeyValueStorage;
  importData: typeof importSaveData;
}

/** One document of a tab, with everything a running game of its own would write. */
class Page {
  readonly storage: KeyValueStorage;
  /** The tab's `sessionStorage`, out of reach once the document is gone: what is left of its code runs on only here. */
  readonly session: MarkStorage;
  readonly gate: SessionGate;
  readonly shown: ("here" | "elsewhere" | null)[] = [];
  skip: (() => void) | null = null;
  /** The answer to "try again or start the game", while that is asked. */
  answer: ((again: boolean) => void) | null = null;
  reloads = 0;
  readonly #leaving = new Set<() => void>();
  started = false;
  /** `reload()` was called; the document goes `UNLOAD_MS` later. */
  reloading = false;
  next: Page | null = null;
  readonly starting: Promise<void>;
  channel: SessionChannel | null = null;
  queries = 0;
  /** The Locks API of this page stops answering `query`, whatever it grants. */
  mute: boolean;
  /** What a frozen page was sent, for when it thaws. */
  #frozen: SessionMessage[] | null = null;

  constructor(
    readonly browser: Browser,
    options: PageOptions = {},
    readonly tab: Tab = { options, session: storageOf(new Map()), importData: importSaveData },
  ) {
    browser.pages.add(this);
    this.mute = tab.options.mute === true;
    this.storage = storageOf(browser.entries);
    this.session = {
      getItem: (key) => (this.alive ? tab.session.getItem(key) : null),
      setItem: (key, value) => void (this.alive && tab.session.setItem(key, value)),
      removeItem: (key) => void (this.alive && tab.session.removeItem(key)),
    };
    const real = browser.locksOf(this);
    const locks: Record<LocksKind, SessionLocks | null> = {
      working: { ...real, query: () => (this.mute ? new Promise(() => undefined) : real.query()) },
      none: null,
      refusing: { request: () => Promise.reject(new Error("SecurityError")), query: real.query },
      silent: {
        request: () => new Promise(() => undefined),
        query: () => (this.queries++, new Promise(() => undefined)),
      },
    };
    this.gate = new SessionGate({
      locks: locks[tab.options.locks ?? "working"],
      open: () => (tab.options.channel === false ? null : this.#channel()),
      marker: this.session,
      reload: () => this.reload(),
      times: { ...TIMES, ...tab.options.times },
    });
    const { indexedDB } = browser;
    this.starting = startSession({
      gate: this.gate,
      wait: {
        show: (where, skip) => {
          this.skip = skip ?? null;
          this.shown.push(where);
        },
        ask: () => new Promise((resolve) => (this.answer = resolve)),
        hide: () => void this.shown.push(null),
      },
      run: async (file) =>
        void (await tab.importData(file, { indexedDB, localStorage: this.storage, platform: "web" })),
      fail: (reason) => leaveRestoreFailure(reason, this.session),
      reload: () => this.reload(),
      marks: this.session,
      local: this.storage,
      hungMs: tab.options.hungMs ?? 5000,
      indexedDB: tab.options.stagedIn ?? indexedDB,
    }).then(() => void (this.started = true));
  }

  get alive(): boolean {
    return this.browser.pages.has(this);
  }

  /** The tab's document now, after however many reloads. */
  get current(): Page {
    return this.next?.current ?? this;
  }

  #channel(): SessionChannel {
    const channel: SessionChannel = {
      onmessage: null,
      postMessage: (message: SessionMessage) => {
        // A document that is gone runs no more timers, and a frozen one runs none now.
        if (!this.alive || this.#frozen) return;
        for (const other of this.browser.pages) if (other !== this) setTimeout(() => other.#hear(message), 0);
      },
    };
    this.channel = channel;
    return channel;
  }

  #hear(message: SessionMessage): void {
    if (!this.alive) return;
    if (this.#frozen) this.#frozen.push(message);
    else this.channel?.onmessage?.({ data: message });
  }

  freeze(): void {
    this.#frozen = [];
  }

  thaw(): void {
    const waiting = this.#frozen ?? [];
    this.#frozen = null;
    for (const message of waiting) this.#hear(message);
  }

  reload(): void {
    if (!this.alive) return;
    this.reloads++;
    if (this.reloading || this.tab.options.deadReload) return;
    this.reloading = true;
    setTimeout(() => this.alive && this.renew(), this.tab.options.unloadMs ?? UNLOAD_MS);
  }

  /** The document goes, with or without a word, and the tab's next one comes. */
  renew(): Page {
    for (const leaving of this.#leaving) leaving();
    this.browser.close(this);
    return (this.next = new Page(this.browser, this.tab.options, this.tab));
  }

  /**
   * What an old session does at any moment it is there, reloading or not: its cached records, written back whole, and by
   * its worker the next move of its game, wherever the log now ends.
   */
  async write(): Promise<void> {
    if (!this.alive || !this.started) return;
    this.storage.setItem("mc-unlocks", "stale");
    this.storage.setItem("mc-settings", '{"version":1,"stale":true}');
    const { indexedDB } = this.browser;
    const games = new IdbGameStorage(indexedDB, { platform: "web" });
    await Promise.all([
      new IdbDeckStorage(indexedDB).put(deck("stale")),
      new IdbCampaignStorage(indexedDB).put({ id: "stale-run", revision: 1, seats: [] } as never),
      ...[0, 1, 2, 3].map((seq) =>
        games.append("g", seq, move("stale"), { commandCount: seq + 1 } as never).catch(() => undefined),
      ),
    ]);
  }

  restore(file: SaveFile, importData: typeof importSaveData = importSaveData): Promise<never> {
    this.tab.importData = importData;
    return requestRestore(file, {
      askOthers: () => this.gate.askOthers(),
      stage: (id, data) => stageFile(id, data, this.browser.indexedDB),
      mark: (mark) => setStagedMark(mark, this.session),
      unmark: () => clearStagedMark(this.session),
      drop: async (id) => void (this.alive && (await dropStagedFile(id, this.browser.indexedDB))),
      onLeaving: (leaving) => {
        this.#leaving.add(leaving);
        return () => void this.#leaving.delete(leaving);
      },
      flush: () => this.gate.flushed(),
      reload: () => this.reload(),
      reloadMs: 100,
      lateMs: 400,
      // A document that is gone runs no more of this.
    }).catch((error: unknown) => (this.alive ? Promise.reject(error) : new Promise<never>(() => undefined)));
  }
}

const deck = (id: string) => ({ id, name: `Deck ${id}`, updatedAt: "2026-12-01T00:00:00.000Z", cards: [] }) as never;
const move = (by: string) => ({ type: by }) as never;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 600 && !done(); i++) await sleep(5);
  expect(done()).toBe(true);
}

/** Game "g", two moves in, every one of them `by`'s. */
async function putGame(indexedDB: IDBFactory, by: string): Promise<void> {
  const meta = {
    id: "g",
    schema: 1,
    config: { scenarioId: "rhino" },
    createdAt: 1,
    updatedAt: 1,
    status: "active",
    round: 1,
    commandCount: 2,
    campaignId: null,
    campaignNodeId: null,
  } as unknown as SaveMeta;
  await new IdbGameStorage(indexedDB, { platform: "web" }).importGame(meta, { by } as never, [move(by), move(by)]);
}

/** A file holding one deck, the game "g" and `unlocks`, as another device exported it. */
async function fileWith(name: string): Promise<SaveFile> {
  const indexedDB = new IDBFactory();
  await new IdbDeckStorage(indexedDB).put(deck(name));
  await putGame(indexedDB, name);
  return exportSaveData({ indexedDB, localStorage: storageOf(new Map([["mc-unlocks", name]])), platform: "web" });
}

async function savedIn({ indexedDB, entries }: Browser) {
  const decks = await new IdbDeckStorage(indexedDB).list();
  const runs = await new IdbCampaignStorage(indexedDB).list();
  const game = await new IdbGameStorage(indexedDB, { platform: "web" }).load("g");
  return {
    decks: decks.map((one) => one.id as string),
    runs: runs.map((one) => one.id as string),
    moves: (game?.commands ?? []).map((one) => one.type as string),
    unlocks: entries.get("mc-unlocks"),
  };
}

/** An import held twice: before its first write to the databases, and at the end, where it reads the installed packs. */
function heldImport() {
  let begun = false;
  let replaced = false;
  let go!: () => void;
  let finish!: () => void;
  const first = new Promise<void>((resolve) => (go = resolve));
  const last = new Promise<void>((resolve) => (finish = resolve));
  const run: typeof importSaveData = async (file, deps) => {
    begun = true;
    await first;
    const result = await importSaveData(file, deps);
    replaced = true;
    await last;
    return result;
  };
  return { run, go, finish, begun: () => begun, replaced: () => replaced };
}

const whole = (name: string) => ({ decks: [name], runs: [], moves: [name, name], unlocks: name });
const RESTORED = whole("restored");

/** Open tabs over one saved game, the first of them the one that restores. */
async function openTabs(...options: PageOptions[]): Promise<{ browser: Browser; tabs: Page[] }> {
  const browser = new Browser();
  await putGame(browser.indexedDB, "mine");
  const tabs = options.map((one) => new Page(browser, one));
  await Promise.all(tabs.map((tab) => tab.starting));
  return { browser, tabs };
}

describe("one import and the game's open sessions (PR #1447 review)", () => {
  for (const [mine, theirs] of [
    ["working", "working"],
    ["none", "none"],
    ["refusing", "refusing"],
    // Locks that fail in one tab only.
    ["working", "none"],
    ["none", "working"],
  ] as const) {
    test(`locks ${mine} here, ${theirs} there: every old page is gone before the first write, and none of theirs lands`, async () => {
      const { browser, tabs } = await openTabs({ locks: mine }, { locks: theirs });
      const [a, b] = tabs as [Page, Page];
      await b.write();
      expect(await savedIn(browser)).toMatchObject({ decks: ["stale"], moves: ["mine", "mine", "stale", "stale"] });

      // Both old sessions write the whole time they are there, the one that restores too, on their way out included.
      let writing = true;
      let late = 0;
      const writer = (async () => {
        while (writing) {
          if ((a.reloading && a.alive) || (b.reloading && b.alive)) late++;
          await Promise.all([a.write(), b.write()]);
          await sleep(1);
        }
      })();
      const held = heldImport();
      void a.restore(await fileWith("restored"), held.run);
      await until(held.begun);
      expect([a.alive, b.alive]).toEqual([false, false]);
      expect(late).toBeGreaterThan(0);
      expect([a.current.started, b.current.started]).toEqual([false, false]);
      held.go();
      await until(held.replaced);
      // Held at the pack read: the databases and localStorage are in, the import is not done.
      await sleep(150);
      expect(b.current.started).toBe(false);
      expect(b.current.shown).toContain("elsewhere");
      expect(a.current.shown).toContain("here");
      expect(await savedIn(browser)).toEqual(RESTORED);
      held.finish();
      await until(() => a.current.started && b.current.started);
      writing = false;
      await writer;
      expect(await savedIn(browser)).toEqual(RESTORED);
      expect(b.current.shown.at(-1)).toBeNull();
      // One reload each, and no more.
      await sleep(150);
      expect(a.next).toBe(a.current);
      expect(b.next).toBe(b.current);
      expect(b.tab.session.getItem(CLOSED_FOR_RESTORE)).toBeNull();
      expect(stagedMark(a.tab.session)).toBeNull();
    });
  }

  test("a tab that does not answer: refused at once, with no tab reloaded or held up", async () => {
    const { browser, tabs } = await openTabs({}, {}, {});
    const [a, frozen, c] = tabs as [Page, Page, Page];
    frozen.freeze();
    const before = await savedIn(browser);
    const held = heldImport();
    await expect(a.restore(await fileWith("restored"), held.run)).rejects.toBeInstanceOf(OtherSessionsOpen);
    expect(held.begun()).toBe(false);
    expect(await savedIn(browser)).toEqual(before);
    expect(tabs.map((tab) => tab.reloading)).toEqual([false, false, false]);
    expect(stagedMark(a.tab.session)).toBeNull();
    expect(browser.holders(SESSION_LOCK)).toBe(3);
    expect(browser.holders(RESTORE_LOCK)).toBe(0);

    // It thaws on a question long given up, and nothing comes of it; asked again it answers.
    frozen.thaw();
    await sleep(50);
    expect(frozen.reloading).toBe(false);
    void a.restore(await fileWith("restored"));
    await until(() => a.next !== null && [a, frozen, c].every((tab) => tab.current.started));
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  test("a tab that freezes once it has answered: nothing is replaced, the player is told why, and it thaws as it was", async () => {
    const { browser, tabs } = await openTabs({}, {}, {});
    const [a, frozen, c] = tabs as [Page, Page, Page];
    const before = await savedIn(browser);
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(() => a.reloading);
    frozen.freeze();
    await until(() => a.next !== null && a.current.started && c.current.started);
    expect(held.begun()).toBe(false);
    expect(await savedIn(browser)).toEqual(before);
    expect(takeRestoreFailure(a.tab.session)).toEqual("other-tabs");
    expect(stagedMark(a.tab.session)).toBeNull();
    // What it was sent meanwhile is over: it keeps its page.
    frozen.thaw();
    await sleep(150);
    expect(frozen.reloading).toBe(false);
    expect(browser.holders(SESSION_LOCK)).toBe(3);
  });

  test("a tab whose reload does nothing keeps its session, and the import is refused", async () => {
    const { browser, tabs } = await openTabs({}, { deadReload: true });
    const [a, stuck] = tabs as [Page, Page];
    const before = await savedIn(browser);
    void a.restore(await fileWith("restored"));
    await until(() => a.next !== null && a.current.started);
    expect(takeRestoreFailure(a.tab.session)).toEqual("other-tabs");
    expect(await savedIn(browser)).toEqual(before);
    await sleep(200);
    // Asked once, though it was told again and again.
    expect(stuck.reloads).toBe(1);
    await stuck.write();
    expect(await savedIn(browser)).toMatchObject({ decks: ["stale"] });
    // It is a session like any other again: it can ask for an import itself.
    expect(await stuck.gate.askOthers()).toEqual({ loose: false });
  });

  test("the importing tab's own reload does nothing: it says so, and a reload much later restores nothing", async () => {
    const { browser, tabs } = await openTabs({ deadReload: true }, {});
    const [a, b] = tabs as [Page, Page];
    await expect(a.restore(await fileWith("restored"))).rejects.toMatchObject({ reason: "no-reload" });
    expect(b.reloading).toBe(false);
    expect(stagedMark(a.tab.session)).toBeNull();
    await sleep(450);
    await a.renew().starting;
    expect(await savedIn(browser)).toMatchObject({ moves: ["mine", "mine"] });
    expect(takeRestoreFailure(a.tab.session)).toBeNull();
  });

  test("a reload slower than the wait for it still restores", async () => {
    const { browser, tabs } = await openTabs({ unloadMs: 200 }, { unloadMs: 200 });
    const [a, b] = tabs as [Page, Page];
    await expect(a.restore(await fileWith("restored"))).rejects.toMatchObject({ reason: "no-reload" });
    await until(() => a.next !== null && a.current.started && b.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
    expect(takeRestoreFailure(a.tab.session)).toBeNull();
    // The other tab's was as slow, and not begun again.
    expect(b.reloads).toBe(1);
  });

  test("the reload ends on the browser's offline page and the tab comes back much later: the old file is not imported", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    const id = "offline";
    await stageFile(id, await fileWith("restored"), browser.indexedDB);
    setStagedMark({ id, loose: false }, a.tab.session);
    browser.close(a);
    await b.write();
    const played = await savedIn(browser);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + STAGED_MS + 1000 });
    try {
      await a.renew().starting;
    } finally {
      vi.useRealTimers();
    }
    expect(await savedIn(browser)).toEqual(played);
    expect(b.reloading).toBe(false);
    expect(takeRestoreFailure(a.tab.session)).toBe("expired");
    expect(stagedMark(a.tab.session)).toBeNull();
    await sleep(20);
    expect(await stagedFile(id, browser.indexedDB)).toBeNull();
  });

  test("a leaving page waits for its queued writes, but not for ever", async () => {
    const { browser, tabs } = await openTabs({}, {}, {});
    const [a, b, c] = tabs as [Page, Page, Page];
    let land!: () => void;
    let landed = false;
    const queued = new Promise<void>((resolve) => (land = resolve));
    b.gate.beforeLeaving(() => queued.then(() => (landed = true)));
    c.gate.beforeLeaving(() => new Promise(() => undefined));
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(() => a.next !== null);
    await sleep(20);
    expect(b.reloading).toBe(false);
    land();
    await until(() => b.reloading);
    expect(landed).toBe(true);
    await until(held.begun);
    expect(c.alive).toBe(false);
    held.go();
    held.finish();
    await until(() => tabs.every((tab) => tab.current.started));
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  for (const locks of ["working", "none"] as const) {
    test(`locks ${locks}: an import never begins in a page that is already reloading for another`, async () => {
      const { browser, tabs } = await openTabs({ locks }, { locks });
      const [a, b] = tabs as [Page, Page];
      const other = await fileWith("second");
      const second = heldImport();
      let settled = false;
      let leaving = false;
      b.gate.beforeLeaving(() => ((leaving = true), new Promise(() => undefined)));
      void a.restore(await fileWith("restored"));
      // Pressed while `b` is on its way out, its queued writes still landing.
      await until(() => leaving);
      expect(b.alive).toBe(true);
      void b.restore(other, second.run).finally(() => (settled = true));
      await until(() => a.current.started && b.current.started);
      await sleep(100);
      expect(settled).toBe(false);
      expect(second.begun()).toBe(false);
      expect(stagedMark(b.tab.session)).toBeNull();
      expect(await savedIn(browser)).toEqual(RESTORED);
    });

    test(`locks ${locks}: two tabs importing at once follow each other, and the last stands whole`, async () => {
      const { browser, tabs } = await openTabs({ locks }, { locks });
      const files = [await fileWith("one"), await fileWith("two")];
      const order: string[] = [];
      let running = 0;
      tabs.forEach((tab, i) => {
        void tab
          .restore(files[i]!, async (file, deps) => {
            expect(++running).toBe(1);
            order.push(["one", "two"][i]!);
            await sleep(60);
            const result = await importSaveData(file, deps);
            await sleep(60);
            running--;
            return result;
          })
          .catch(() => undefined);
      });
      await until(() => tabs.every((tab) => tab.next !== null && tab.current.started && !tab.current.reloading));
      await sleep(200);
      await until(() => tabs.every((tab) => tab.current.started && !tab.current.reloading));
      expect(order.length).toBeGreaterThan(0);
      expect(new Set(order).size).toBe(order.length);
      expect(await savedIn(browser)).toEqual(whole(order.at(-1)!));
      expect(tabs.map((tab) => takeRestoreFailure(tab.tab.session))).toEqual([null, null]);
    });
  }

  test("the importing page is reloaded half way: the next one does it again, whole", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    a.tab.importData = importSaveData;
    a.current.renew();
    await until(() => a.current.started && b.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  test("the importing tab is closed half way: the one that waited finishes the import before it starts", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    browser.close(a.current);
    await until(() => b.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
    expect(begunRestore(b.current.storage)).toBeNull();
  });

  test("the app is killed half way: the next launch, however late, finishes the import", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    browser.close(a.current);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 5 * STAGED_MS });
    try {
      // A new tab, with no mark; and another beside it.
      const launched = [new Page(browser), new Page(browser)];
      await until(() => launched.every((page) => page.current.started));
      expect(launched.map((page) => takeRestoreFailure(page.tab.session))).toEqual([null, null]);
    } finally {
      vi.useRealTimers();
    }
    expect(await savedIn(browser)).toEqual(RESTORED);
    const next = new Page(browser);
    await next.starting;
    expect(next.shown).toEqual([null]);
  });

  test("an import that ends every page it runs in: the player is asked, and starting the game gives it up", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    let runs = 0;
    void a.restore(await fileWith("restored"), () => (runs++, new Promise(() => undefined)));
    for (let page = 1; page <= RESTORE_TRIES; page++) {
      await until(() => runs === page);
      a.current.renew();
    }
    await until(() => a.current.answer !== null);
    expect([runs, a.current.started]).toEqual([RESTORE_TRIES, false]);
    a.current.answer!(false);
    await a.current.starting;
    expect(takeRestoreFailure(a.tab.session)).toBe("interrupted");
    expect([stagedMark(a.tab.session), begunRestore(a.current.storage)]).toEqual([null, null]);
    const next = new Page(browser);
    await next.starting;
    expect(next.shown).toEqual([null]);
  });

  test("an import that fails: no tab starts on it until it is done", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    void a.restore(await fileWith("restored"), () => Promise.reject(new Error("quota")));
    await until(() => a.current.answer !== null);
    await sleep(100);
    expect([a.current.started, b.current.started]).toEqual([false, false]);
    a.tab.importData = importSaveData;
    a.current.answer!(true);
    await until(() => a.current.started && b.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
    expect(takeRestoreFailure(a.tab.session)).toBeNull();
  });

  test("an import that hangs: the page can be reloaded, not started, and the next one finishes it", async () => {
    const { browser, tabs } = await openTabs({ hungMs: 100 });
    const [a] = tabs as [Page];
    let hung = false;
    void a.restore(await fileWith("restored"), () => ((hung = true), new Promise(() => undefined)));
    await until(() => hung);
    expect(a.current.skip).toBeNull();
    await until(() => a.current.skip !== null);
    expect([a.current.started, a.current.shown.at(-1)]).toEqual([false, "here"]);
    a.tab.importData = importSaveData;
    a.current.skip!();
    await until(() => a.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
  });
});

describe("a session's start", () => {
  test("with no import about, no wait shows and the session is counted", async () => {
    const browser = new Browser();
    const a = new Page(browser);
    await a.starting;
    expect(a.shown).toEqual([null]);
    expect(browser.holders(SESSION_LOCK)).toBe(1);
  });

  test("no Locks API, one that refuses, or one that never answers: the game starts as ever, and an import runs", async () => {
    for (const options of [
      { locks: "none" },
      { locks: "refusing" },
      { locks: "silent" },
      { channel: false },
    ] as const) {
      const browser = new Browser();
      const page = new Page(browser, options);
      await page.starting;
      expect(page.shown).toEqual([null]);
      void page.restore(await fileWith("restored"));
      await until(() => page.next !== null && page.current.started);
      expect(await savedIn(browser)).toEqual(RESTORED);
      // A Locks API that answers nothing is asked once a start.
      if ("locks" in options && options.locks === "silent") expect(page.current.queries).toBe(1);
    }
  });

  test("a tab opened during an import waits with a line, then starts", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    const late = new Page(browser);
    await sleep(120);
    expect(late.started).toBe(false);
    expect(late.shown).toContain("elsewhere");
    expect(late.skip).toBeNull();
    held.go();
    held.finish();
    await late.starting;
    expect(late.storage.getItem("mc-unlocks")).toBe("restored");
  });

  test("the lock is taken for an import nobody is heard running: the game waits until that page is gone", async () => {
    const browser = new Browser();
    const ghost = new Page(browser, { locks: "none", channel: false });
    void browser.locksOf(ghost).request(SESSION_LOCK, { mode: "exclusive" }, () => new Promise(() => undefined));
    const page = new Page(browser);
    await until(() => page.shown.length > 0);
    page.mute = true;
    await sleep(400);
    expect([page.started, page.skip]).toEqual([false, null]);
    browser.close(ghost);
    await page.starting;
    expect(browser.holders(SESSION_LOCK)).toBe(1);
  });

  for (const locks of ["working", "none"] as const) {
    for (const muted of locks === "working" ? [false, true] : [false]) {
      test(`locks ${locks}${muted ? ", then silent" : ""}: no tab starts beside an import held mid-write, and its file is kept until it ends`, async () => {
        const { browser, tabs } = await openTabs({ locks }, { locks });
        const [a, b] = tabs as [Page, Page];
        // Half of it is written, and it goes on only when told to: slow, or hung.
        let half = false;
        let go!: () => void;
        const told = new Promise<void>((resolve) => (go = resolve));
        void a.restore(await fileWith("restored"), async (file, deps) => {
          await new IdbDeckStorage(browser.indexedDB).put(deck("half"));
          half = true;
          await told;
          return importSaveData(file, deps);
        });
        await until(() => half && b.next !== null && b.current.shown.length > 0);
        b.current.mute = muted;
        // Nothing is heard from the importing page either: frozen, or its timers held back.
        if (muted) a.current.freeze();
        const late = new Page(browser, { locks, mute: muted });
        await sleep(400);
        // Nothing to press, nothing open, nothing given up.
        for (const page of [b.current, late]) {
          expect([page.started, page.skip, page.answer]).toEqual([false, null, null]);
          await page.write();
        }
        const id = begunRestore(b.current.storage);
        expect(id).not.toBeNull();
        expect(await stagedFile(id!, browser.indexedDB)).not.toBeNull();
        expect(half).toBe(true);
        go();
        await until(() => [a, b].every((page) => page.current.started) && late.current.started);
        expect(await savedIn(browser)).toEqual(RESTORED);
        expect(begunRestore(b.current.storage)).toBeNull();
        expect([a, b, late].map((page) => takeRestoreFailure(page.tab.session))).toEqual([null, null, null]);
      });
    }
  }

  test("the hung import's tab is closed, as the waiting one says: that one finishes it, then starts", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    let hung = false;
    void a.restore(await fileWith("restored"), () => ((hung = true), new Promise(() => undefined)));
    await until(() => hung && b.next !== null);
    await sleep(200);
    expect(b.current.started).toBe(false);
    browser.close(a.current);
    await until(() => b.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  test("a page that cannot read the file of an import running elsewhere gives nothing up", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    const id = begunRestore(a.current.storage)!;
    const broken = {
      open: () => {
        throw new Error("UnknownError");
      },
    } as unknown as IDBFactory;
    const late = new Page(browser, { stagedIn: broken });
    await sleep(200);
    expect([late.started, late.answer]).toEqual([false, null]);
    expect(await stagedFile(id, browser.indexedDB)).not.toBeNull();
    held.go();
    held.finish();
    await late.starting;
    expect(await savedIn(browser)).toEqual(RESTORED);
    expect(takeRestoreFailure(late.tab.session)).toBeNull();
  });

  test("the copy of an importing tab that cannot read the file leaves the import its own", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    const id = begunRestore(a.current.storage)!;
    // Its mark was copied before the import began, and its read fails after.
    browser.entries.delete("mcrestore.begun");
    const session = storageOf(new Map());
    setStagedMark({ id, loose: false }, session);
    const broken = {
      open: () => {
        browser.entries.set("mcrestore.begun", id);
        throw new Error("UnknownError");
      },
    } as unknown as IDBFactory;
    const copy = new Page(browser, {}, { options: { stagedIn: broken }, session, importData: importSaveData });
    await sleep(150);
    expect([copy.started, begunRestore(copy.storage)]).toEqual([false, id]);
    expect(await stagedFile(id, browser.indexedDB)).not.toBeNull();
    held.go();
    held.finish();
    await copy.starting;
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  test("an unfinished import that another session keeps out is settled before any other page may begin it", async () => {
    const { browser, tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    browser.close(a.current);
    const stays = new Page(new Browser());
    void browser.locksOf(stays).request(SESSION_LOCK, { mode: "shared" }, () => new Promise(() => undefined));
    const asking = new Page(browser);
    await until(() => asking.answer !== null);
    const other = new Page(browser);
    await sleep(400);
    expect(browser.holders(RESTORE_LOCK)).toBe(1);
    expect([other.started, other.answer]).toEqual([false, null]);
    asking.answer!(false);
    await Promise.all([asking.starting, other.starting]);
    expect([takeRestoreFailure(asking.tab.session), takeRestoreFailure(other.tab.session)]).toEqual([
      "interrupted",
      null,
    ]);
  });

  test("while one tab asks whether to give an import up, no other begins it", async () => {
    const { tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    let runs = 0;
    void a.restore(await fileWith("restored"), () => (runs++, Promise.reject(new Error("quota"))));
    await until(() => a.current.answer !== null);
    b.tab.importData = () => (runs++, Promise.reject(new Error("beside it")));
    await sleep(200);
    expect([runs, b.current.started, b.current.answer]).toEqual([1, false, null]);
    a.current.answer!(false);
    await until(() => a.current.started && b.current.started);
    expect(runs).toBe(1);
  });
});
