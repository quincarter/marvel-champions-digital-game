import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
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
import { clearStagedMark, setStagedMark, stagedMark, stageFile, type MarkStorage } from "./staged-restore.js";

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
  silentMs: 200,
  longMs: 5000,
  aloneMs: 300,
  answerMs: 80,
  strayMs: 30,
  flushMs: 60,
  reloadMs: 100,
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
  started = false;
  /** `reload()` was called; the document goes `UNLOAD_MS` later. */
  reloading = false;
  next: Page | null = null;
  readonly starting: Promise<void>;
  channel: SessionChannel | null = null;
  queries = 0;
  /** What a frozen page was sent, for when it thaws. */
  #frozen: SessionMessage[] | null = null;

  constructor(
    readonly browser: Browser,
    options: PageOptions = {},
    readonly tab: Tab = { options, session: storageOf(new Map()), importData: importSaveData },
  ) {
    browser.pages.add(this);
    this.storage = storageOf(browser.entries);
    this.session = {
      getItem: (key) => (this.alive ? tab.session.getItem(key) : null),
      setItem: (key, value) => void (this.alive && tab.session.setItem(key, value)),
      removeItem: (key) => void (this.alive && tab.session.removeItem(key)),
    };
    const real = browser.locksOf(this);
    const locks: Record<LocksKind, SessionLocks | null> = {
      working: real,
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
          this.skip = skip;
          this.shown.push(where);
        },
        hide: () => void this.shown.push(null),
      },
      run: async (file) =>
        void (await tab.importData(file, { indexedDB, localStorage: this.storage, platform: "web" })),
      fail: (failure) => leaveRestoreFailure(failure, this.session),
      marks: this.session,
      indexedDB,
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
    if (!this.alive || this.reloading || this.tab.options.deadReload) return;
    this.reloading = true;
    setTimeout(() => this.alive && this.renew(), UNLOAD_MS);
  }

  /** The document goes, with or without a word, and the tab's next one comes. */
  renew(): Page {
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
      flush: () => this.gate.flushed(),
      reload: () => this.reload(),
      reloadMs: 100,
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
    expect(takeRestoreFailure(a.tab.session)).toEqual({ reason: "other-tabs" });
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
    expect(takeRestoreFailure(a.tab.session)).toEqual({ reason: "other-tabs" });
    expect(await savedIn(browser)).toEqual(before);
    await sleep(200);
    expect(stuck.tab.session.getItem(CLOSED_FOR_RESTORE)).toBeNull();
    await stuck.write();
    expect(await savedIn(browser)).toMatchObject({ decks: ["stale"] });
    // It is a session like any other again: it can ask for an import itself.
    expect(await stuck.gate.askOthers()).toEqual({ loose: false });
  });

  test("the importing tab's own reload does nothing: it says so, and a later reload restores nothing", async () => {
    const { browser, tabs } = await openTabs({ deadReload: true }, {});
    const [a, b] = tabs as [Page, Page];
    await expect(a.restore(await fileWith("restored"))).rejects.toMatchObject({ reason: "no-reload" });
    expect(b.reloading).toBe(false);
    await a.renew().starting;
    expect(await savedIn(browser)).toMatchObject({ moves: ["mine", "mine"] });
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

  test("the importing tab is closed: the waiting one starts", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    browser.close(a.current);
    await until(() => b.current.started);
  });

  test("an import that ends every page it runs in is given up, and the player is told", async () => {
    const { tabs } = await openTabs({});
    const [a] = tabs as [Page];
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    for (let page = 1; page < RESTORE_TRIES; page++) {
      const next = a.current.renew();
      await sleep(80);
      expect(next.started).toBe(false);
    }
    await a.current.renew().starting;
    expect(takeRestoreFailure(a.tab.session)).toEqual({ reason: "interrupted" });
    expect(stagedMark(a.tab.session)).toBeNull();
  });

  test("an import that fails: both tabs start, and the one that asked has the reason, once", async () => {
    const { browser, tabs } = await openTabs({}, {});
    const [a, b] = tabs as [Page, Page];
    void a.restore(await fileWith("restored"), () => Promise.reject(new Error("quota")));
    await until(() => a.next !== null && a.current.started && b.current.started);
    expect(takeRestoreFailure(a.tab.session)).toEqual({ detail: "quota" });
    expect(takeRestoreFailure(a.tab.session)).toBeNull();
    expect(takeRestoreFailure(b.tab.session)).toBeNull();
    expect(browser.holders(SESSION_LOCK)).toBe(2);
    const next = a.current.renew();
    await next.starting;
    expect(next.shown).toEqual([null]);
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

  test("the lock is taken for an import nobody is heard running: after a while the player may start anyway", async () => {
    const browser = new Browser();
    const ghost = new Page(browser, { locks: "none", channel: false });
    void browser.locksOf(ghost).request(SESSION_LOCK, { mode: "exclusive" }, () => new Promise(() => undefined));
    const page = new Page(browser);
    await until(() => page.shown.length > 0);
    expect(page.skip).toBeNull();
    await until(() => page.skip !== null);
    expect(page.started).toBe(false);
    page.skip!();
    await page.starting;
    // Its share comes when the lock is free after all, and is kept.
    browser.close(ghost);
    await until(() => browser.holders(SESSION_LOCK) === 1);
  });

  for (const locks of ["working", "none"] as const) {
    test(`locks ${locks}: an import that is heard but never ends: after a long wait the player may start anyway`, async () => {
      const { tabs } = await openTabs({ locks }, { locks, times: { silentMs: 60_000, longMs: 300 } });
      const [a, b] = tabs as [Page, Page];
      const held = heldImport();
      void a.restore(await fileWith("restored"), held.run);
      await until(() => held.begun() && b.next !== null && b.current.shown.length > 0);
      expect(b.current.skip).toBeNull();
      await until(() => b.current.skip !== null);
      b.current.skip!();
      await b.current.starting;
    });
  }
});
