/**
 * Whether a tab is left that the session gate (`session-gate.ts`) cannot see: one still running a version of the game from
 * before the gate, which takes no lock and answers no question (Codex review of PR #1447).
 *
 * Such a tab gives itself away by its databases. Every version opens `mc-packs` as it starts, and the saves, decks and
 * campaigns as it needs them, keeps each connection for good and does not let go of it when another page asks to change the
 * database's version. So that is asked for here, and taken back (the upgrade is aborted, which leaves the database as it
 * was, or not there): while a connection is open anywhere the browser holds the request back, and this answers false.
 *
 * Only for a page that has opened none of them itself, with the sessions the gate does see gone. A request held back cannot
 * be withdrawn, and the page's own opens would wait behind it: after a false, the page has to reload before it opens them
 * (`held`). Not seen: a tab of such a version that has not got as far as its first database.
 */
import { SAVED_DATABASES } from "./databases.js";

/** The databases looked at: name and current version. `mc-packs` is `packs/pack-store.ts`'s. */
export const WATCHED_DATABASES: readonly { readonly name: string; readonly version: number }[] = [
  { name: "mc-packs", version: 1 },
  ...SAVED_DATABASES.map(({ name, version }) => ({ name, version })),
];

export class OlderTabs {
  #waiting = 0;

  constructor(private readonly factory: () => IDBFactory = () => globalThis.indexedDB) {}

  /** A request is still held back: this page must reload before it opens a database. */
  get held(): boolean {
    return this.#waiting > 0;
  }

  /** True once no page has any of the databases open; false where one still has after `ms`. Never rejects. */
  async gone(ms: number): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), ms)));
    try {
      const all = Promise.all(WATCHED_DATABASES.map((one) => this.#closed(one))).then(() => true);
      return await Promise.race([all, late]);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Resolves when nobody has the database open; its version and contents stay as they are. */
  #closed({ name, version }: { readonly name: string; readonly version: number }): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = this.factory().open(name, version + 1);
      this.#waiting++;
      let free = false;
      request.onupgradeneeded = () => {
        free = true;
        request.transaction!.abort();
      };
      // Not reached: the upgrade never commits.
      request.onsuccess = () => {
        this.#waiting--;
        request.result.close();
        resolve();
      };
      request.onerror = (event) => {
        event.preventDefault();
        this.#waiting--;
        // A database already past that version is a newer game's, whose tabs the gate sees.
        if (free || request.error?.name === "VersionError") resolve();
        else reject(request.error ?? new Error(`could not look at ${name}`));
      };
    });
  }
}

/** This page's look, shared by the gate and the start. */
export const olderTabs = new OlderTabs();
