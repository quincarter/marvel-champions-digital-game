/**
 * `window.__mcResetForTest` (dev and e2e builds only, `main.ts`): puts a running game back to a fresh start without
 * reloading the page, for the e2e suite's live page (`e2e/live-page.ts`). One page per Playwright worker boots the game
 * once; between specs this hook stops every screen, clears the page's storage, writes the next spec's, re-reads
 * settings (language and theme with them) and progress, puts the spec's address in place and opens its screen: Title,
 * or a `?screen=` dev jump.
 *
 * What it cannot reset is what a module keeps for the life of the page: the `?unlock=all` reading (`progression.ts`),
 * a game in the session store, caches of what the screens read once. So only specs that start on a screen, read no
 * saved games and keep the live page's `?unlock=all` use the live page; a game-playing spec stays on a fresh page.
 */

export interface ResetForTestOptions {
  /** The address query the next spec opens with, without the `?` (`"unlock=all&screen=settings"`). */
  readonly query?: string;
  /** Local storage after the reset, key to raw value; everything else is cleared. */
  readonly storage?: Readonly<Record<string, string>>;
}

/** What the reset works through: the running game and page, or fakes in a test. */
export interface ResetForTestDeps {
  /**
   * Stops every screen and overlay, leaving the always-on edge scenes (music, the chrome buttons), and resolves once
   * each has shut down and what they scheduled on the way out has run: nothing of theirs writes after the clear.
   */
  stopScreens(): Promise<void>;
  readonly localStorage: Pick<Storage, "clear" | "setItem">;
  readonly sessionStorage: Pick<Storage, "clear">;
  /** Empties every IndexedDB database the page has, keeping the databases (and the open connections) in place. */
  clearDatabases(): Promise<void>;
  /** Re-reads settings from local storage and applies them: language, theme and the rest. */
  reloadSettings(): void;
  /** Re-reads the player's progress (`progression.ts`). */
  refreshProgress(): Promise<unknown>;
  /** Puts `url` in the address bar without loading it. */
  setAddress(url: string): void;
  /** The dev jump the address names, or null for none (`boot-dev-jump.ts`). */
  devJump(): Promise<{ readonly key: string; readonly data?: object } | null>;
  /** Opens the dev jump's screen (`boot.ts`'s `enterDevJump`). */
  enterJump(jump: { readonly key: string; readonly data?: object }): void;
  /** Opens Title. */
  openTitle(): void;
}

/** Resets the page for the next spec and opens its screen; resolves with that screen's key once it is asked for. */
export async function resetForTest(deps: ResetForTestDeps, options: ResetForTestOptions = {}): Promise<string> {
  await deps.stopScreens();
  deps.localStorage.clear();
  deps.sessionStorage.clear();
  for (const [key, value] of Object.entries(options.storage ?? {})) deps.localStorage.setItem(key, value);
  await deps.clearDatabases();
  deps.reloadSettings();
  await deps.refreshProgress();
  const query = (options.query ?? "").replace(/^\?/, "");
  deps.setAddress(query ? `/?${query}` : "/");
  const jump = await deps.devJump();
  if (jump) {
    deps.enterJump(jump);
    return jump.key;
  }
  deps.openTitle();
  return "Title";
}

/** Empties every object store of every database `indexedDB.databases()` lists. */
export async function clearAllDatabases(idb: IDBFactory = indexedDB): Promise<void> {
  const databases = await idb.databases();
  await Promise.all(
    databases.map(
      ({ name }) =>
        new Promise<void>((resolve, reject) => {
          if (!name) return resolve();
          const open = idb.open(name);
          open.onerror = () => reject(open.error);
          // A database this page never made would be created by the open: there are none, as `databases()` listed it.
          open.onsuccess = () => {
            const db = open.result;
            const stores = [...db.objectStoreNames];
            if (stores.length === 0) {
              db.close();
              return resolve();
            }
            const tx = db.transaction(stores, "readwrite");
            for (const store of stores) tx.objectStore(store).clear();
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              reject(tx.error);
            };
          };
        }),
    ),
  );
}
