import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { replaceSaveData } from "./replace-save-data.js";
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
import { sealSaveDataStorage } from "./storage-seal.js";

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
          if (options.ifAvailable && !this.#grantable(claim, this.#queue)) {
            void callback(null).then(resolve, reject);
            return;
          }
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

/** The browser's `localStorage` as one page has it: its own `Storage` class, so sealing it seals this page alone. */
function storageOf(entries: Map<string, string>): KeyValueStorage & { clear(): void } {
  class PageStorage {
    get length(): number {
      return entries.size;
    }
    key(index: number): string | null {
      return [...entries.keys()][index] ?? null;
    }
    getItem(key: string): string | null {
      return entries.get(key) ?? null;
    }
    setItem(key: string, value: string): void {
      entries.set(key, value);
    }
    removeItem(key: string): void {
      entries.delete(key);
    }
    clear(): void {
      entries.clear();
    }
  }
  return new PageStorage();
}

const TIMES: SessionTimes = {
  graceMs: 10,
  lookMs: 10,
  queryMs: 50,
  beatMs: 10,
  quietMs: 60,
  silentMs: 200,
  aloneMs: 300,
  answerMs: 40,
};

interface PageOptions {
  readonly locks?: "working" | "none" | "refusing" | "silent";
  readonly channel?: boolean;
  /** Hears nothing and never reloads: frozen. */
  readonly frozen?: boolean;
}

/** One document of a tab; `tab` is the tab's `sessionStorage`, which a reload keeps. */
class Page {
  readonly storage: KeyValueStorage & { clear(): void };
  readonly gate: SessionGate;
  readonly shown: (string | null)[] = [];
  skip: (() => void) | null = null;
  started = false;
  next: Page | null = null;
  readonly starting: Promise<void>;
  channel: SessionChannel | null = null;

  constructor(
    readonly browser: Browser,
    readonly options: PageOptions = {},
    readonly tab: KeyValueStorage = storageOf(new Map()),
  ) {
    browser.pages.add(this);
    this.storage = storageOf(browser.entries);
    const how = options.locks ?? "working";
    const real = browser.locksOf(this);
    const locks: Record<string, SessionLocks | null> = {
      working: real,
      none: null,
      refusing: { request: () => Promise.reject(new Error("SecurityError")), query: real.query },
      silent: { request: () => new Promise(() => undefined), query: () => new Promise(() => undefined) },
    };
    this.gate = new SessionGate({
      locks: locks[how]!,
      open: () => (options.channel === false ? null : this.#channel()),
      marker: tab,
      seal: () => sealSaveDataStorage(this.storage),
      reload: () => this.reload(),
      times: TIMES,
    });
    this.starting = this.gate
      .start({
        show: (skip) => {
          this.skip = skip;
          this.shown.push("waiting");
        },
        hide: () => void this.shown.push(null),
      })
      .then(() => void (this.started = true));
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
        // A document that is gone runs no more timers.
        if (!this.alive) return;
        for (const other of this.browser.pages) {
          if (other === this || other.options.frozen) continue;
          setTimeout(() => other.alive && other.channel?.onmessage?.({ data: message }), 0);
        }
      },
    };
    this.channel = channel;
    return channel;
  }

  reload(): void {
    if (!this.alive) return;
    this.browser.close(this);
    this.next = new Page(this.browser, this.options, this.tab);
  }

  /** What an old session does at any moment: its cached records, written back whole, by the page and by its worker. */
  async write(): Promise<void> {
    if (!this.alive || !this.started) return;
    this.storage.setItem("mc-unlocks", "stale");
    this.storage.setItem("mc-settings", '{"version":1,"stale":true}');
    const { indexedDB } = this.browser;
    await Promise.all([
      new IdbDeckStorage(indexedDB).put(deck("stale")),
      new IdbCampaignStorage(indexedDB).put({ id: "stale-run", revision: 1, seats: [] } as never),
    ]);
  }

  restore(file: SaveFile, importData: typeof importSaveData = importSaveData): Promise<never> {
    const { indexedDB } = this.browser;
    return replaceSaveData(file, {
      whileAlone: (work) => this.gate.whileAlone(work),
      whileSyncPaused: (work) => work(),
      seal: () => sealSaveDataStorage(this.storage),
      importData: (data, storage) => importData(data, { indexedDB, localStorage: storage, platform: "web" }),
      leaveMods: () => undefined,
      reload: () => this.reload(),
    });
  }
}

const deck = (id: string) => ({ id, name: `Deck ${id}`, updatedAt: "2026-12-01T00:00:00.000Z", cards: [] }) as never;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !done(); i++) await sleep(5);
  expect(done()).toBe(true);
}

/** A file holding one deck and `unlocks`, as another device exported it. */
async function fileWith(name: string): Promise<SaveFile> {
  const indexedDB = new IDBFactory();
  const storage = storageOf(new Map([["mc-unlocks", name]]));
  await new IdbDeckStorage(indexedDB).put(deck(name));
  return exportSaveData({ indexedDB, localStorage: storage, platform: "web" });
}

async function savedIn(browser: Browser) {
  const decks = await new IdbDeckStorage(browser.indexedDB).list();
  const runs = await new IdbCampaignStorage(browser.indexedDB).list();
  return {
    decks: decks.map((one) => one.id as string),
    runs: runs.map((one) => one.id as string),
    unlocks: browser.entries.get("mc-unlocks"),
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

const RESTORED = { decks: ["restored"], runs: [], unlocks: "restored" };

describe("one import and the game's other open sessions (PR #1447 review)", () => {
  for (const locks of ["working", "none", "refusing"] as const) {
    test(`locks ${locks}: the other tab is gone before the first write, and its stale writes never land`, async () => {
      const browser = new Browser();
      const a = new Page(browser, { locks });
      const b = new Page(browser, { locks });
      await Promise.all([a.starting, b.starting]);
      await b.write();
      expect((await savedIn(browser)).decks).toEqual(["stale"]);

      // Both tabs' old sessions go on writing the whole time: `b`'s at every moment it exists.
      let writing = true;
      const writer = (async () => {
        while (writing) {
          await b.write();
          await b.current.write();
          await sleep(1);
        }
      })();
      const held = heldImport();
      void a.restore(await fileWith("restored"), held.run);
      await until(held.begun);
      expect(b.alive).toBe(false);
      expect(b.current.started).toBe(false);
      held.go();
      await until(held.replaced);
      // Held at the pack read: the databases and localStorage are in, the import is not done.
      await sleep(150);
      expect(b.current.started).toBe(false);
      expect(b.current.shown).toContain("waiting");
      expect(await savedIn(browser)).toEqual(RESTORED);
      writing = false;
      await writer;
      held.finish();
      await until(() => a.current !== a && a.current.started && b.current.started);
      expect(await savedIn(browser)).toEqual(RESTORED);
      expect(b.current.storage.getItem("mc-unlocks")).toBe("restored");
      expect(b.current.shown.at(-1)).toBeNull();
      // One reload each, and no more.
      expect(a.next).toBe(a.current);
      expect(b.next).toBe(b.current);
      expect(b.tab.getItem(CLOSED_FOR_RESTORE)).toBeNull();
    });
  }

  test("a frozen tab: nothing is replaced, and every tab is usable again, the import included", async () => {
    const browser = new Browser();
    const a = new Page(browser);
    const frozen = new Page(browser, { frozen: true });
    const c = new Page(browser);
    await Promise.all([a.starting, frozen.starting, c.starting]);
    await a.write();
    const before = await savedIn(browser);
    const held = heldImport();
    await expect(a.restore(await fileWith("restored"), held.run)).rejects.toBeInstanceOf(OtherSessionsOpen);
    expect(held.begun()).toBe(false);
    expect(await savedIn(browser)).toEqual(before);
    expect(a.alive).toBe(true);
    await until(() => c.current.started);
    expect(browser.holders(SESSION_LOCK)).toBe(3);
    expect(browser.holders(RESTORE_LOCK)).toBe(0);
    // Not sealed.
    a.storage.setItem("mc-unlocks", "a");
    c.current.storage.setItem("mc-guide", "c");
    expect([browser.entries.get("mc-unlocks"), browser.entries.get("mc-guide")]).toEqual(["a", "c"]);

    browser.close(frozen);
    void a.restore(await fileWith("restored"));
    await until(() => a.current !== a && a.current.started && c.current.started);
    expect(await savedIn(browser)).toEqual(RESTORED);
  });

  for (const locks of ["working", "none"] as const) {
    test(`locks ${locks}: two tabs importing at once: one goes through whole, the other is gone`, async () => {
      const browser = new Browser();
      const tabs = [new Page(browser, { locks }), new Page(browser, { locks })];
      await Promise.all(tabs.map((tab) => tab.starting));
      const held = tabs.map(() => heldImport());
      const files = [await fileWith("one"), await fileWith("two")];
      tabs.forEach((tab, i) => void tab.restore(files[i]!, held[i]!.run).catch(() => undefined));
      await until(() => held.some((one) => one.begun()));
      await sleep(80);
      expect(held.filter((one) => one.begun())).toHaveLength(1);
      const winner = held[0]!.begun() ? 0 : 1;
      expect(tabs[1 - winner]!.alive).toBe(false);
      expect(tabs[1 - winner]!.current.started).toBe(false);
      held[winner]!.go();
      held[winner]!.finish();
      await until(() => tabs.every((tab) => tab.current.started));
      expect(await savedIn(browser)).toMatchObject({ unlocks: ["one", "two"][winner] });
    });
  }

  test("the importing tab crashes: the waiting one starts", async () => {
    const browser = new Browser();
    const a = new Page(browser);
    const b = new Page(browser);
    await Promise.all([a.starting, b.starting]);
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    browser.close(a);
    await until(() => b.current.started);
  });

  test("an import that fails gives the lock back, and the other tab starts", async () => {
    const browser = new Browser();
    const a = new Page(browser);
    const b = new Page(browser);
    await Promise.all([a.starting, b.starting]);
    const failing = (): Promise<never> => Promise.reject(new Error("quota"));
    await expect(a.restore(await fileWith("restored"), failing)).rejects.toThrow("quota");
    await until(() => b.current.started);
    expect(browser.holders(SESSION_LOCK)).toBe(2);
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

  test("no Locks API, one that refuses, or one that never answers: the game starts as ever", async () => {
    for (const options of [
      { locks: "none" },
      { locks: "refusing" },
      { locks: "silent" },
      { channel: false },
    ] as const) {
      const page = new Page(new Browser(), options);
      await page.starting;
      expect(page.shown).toEqual([null]);
      let ran = false;
      await page.gate.whileAlone(async () => void (ran = true));
      expect(ran).toBe(true);
    }
  });

  test("a tab opened during an import waits with a line, then starts", async () => {
    const browser = new Browser();
    const a = new Page(browser);
    await a.starting;
    const held = heldImport();
    void a.restore(await fileWith("restored"), held.run);
    await until(held.begun);
    const late = new Page(browser);
    await sleep(120);
    expect(late.started).toBe(false);
    expect(late.shown).toContain("waiting");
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
});
