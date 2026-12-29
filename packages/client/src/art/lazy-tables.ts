/**
 * Text tables by language, each a data module fetched on first use, so a player downloads only the ones their settings
 * read: the Spanish card text (`view/card-text.ts`) and the V2 scans' wording (`art/v2-text.ts`).
 */
import { announceLanguageChange } from "../language-change.js";

/** How long `bringIn` waits before each retry of a failed load. */
const RETRY_DELAYS_MS: readonly number[] = [2_000, 10_000, 30_000, 60_000];

export interface BringInOptions {
  readonly announce?: () => void;
  readonly schedule?: (retry: () => void, ms: number) => void;
}

export class LazyTables<Lang extends string, Table> {
  readonly #importer: (lang: Lang) => Promise<Table>;
  readonly #loaded = new Map<Lang, Table>();
  readonly #loading = new Map<Lang, Promise<boolean>>();
  /** The languages `bringIn` is at work on, between its retries too. */
  readonly #bringing = new Set<Lang>();

  constructor(importer: (lang: Lang) => Promise<Table>) {
    this.#importer = importer;
  }

  ready(lang: Lang): boolean {
    return this.#loaded.has(lang);
  }

  get(lang: Lang): Table | undefined {
    return this.#loaded.get(lang);
  }

  /**
   * Loads the language's table. Resolves true once it is in (at once for one already loaded) and false when the import
   * failed: a failure is not cached, so the next call retries.
   */
  load(lang: Lang, importer: (lang: Lang) => Promise<Table> = this.#importer): Promise<boolean> {
    if (this.ready(lang)) return Promise.resolve(true);
    let pending = this.#loading.get(lang);
    if (!pending) {
      pending = importer(lang).then(
        (table) => {
          this.#loaded.set(lang, table);
          this.#loading.delete(lang);
          return true;
        },
        () => {
          this.#loading.delete(lang);
          return false;
        },
      );
      this.#loading.set(lang, pending);
    }
    return pending;
  }

  /**
   * Loads the table in the background and, once it is in, announces a language change so every screen built meanwhile
   * without it (an open Inspect sheet, a deck list) redraws. A failed load retries after each of `RETRY_DELAYS_MS`.
   * Asked for again meanwhile, it carries on as it was: one redraw, one line of retries.
   */
  bringIn(lang: Lang, options: BringInOptions = {}, importer: (lang: Lang) => Promise<Table> = this.#importer): void {
    if (this.ready(lang) || this.#bringing.has(lang)) return;
    this.#bringing.add(lang);
    const announce = options.announce ?? announceLanguageChange;
    const schedule = options.schedule ?? ((retry, ms) => void setTimeout(retry, ms));
    const attempt = (tries: number): void => {
      void this.load(lang, importer).then((ok) => {
        if (!ok && tries < RETRY_DELAYS_MS.length) {
          schedule(() => attempt(tries + 1), RETRY_DELAYS_MS[tries]!);
          return;
        }
        this.#bringing.delete(lang);
        if (ok) announce();
      });
    };
    attempt(0);
  }

  /** Test hook: forget the loaded tables. */
  reset(): void {
    this.#loaded.clear();
    this.#loading.clear();
    this.#bringing.clear();
  }
}
