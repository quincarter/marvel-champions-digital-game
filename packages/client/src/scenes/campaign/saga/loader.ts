/**
 * The Saga's loads, in order. Loads overlap (a pack change, a language switch and an unlock completion all ask for the shelf again), so
 * each takes a number and only the newest may write the state: a slower, older read that finishes later does nothing. The featured
 * volume is kept by its campaign (a pack change may reorder the numbers). A failed read leaves the shelf as it was with a line saying
 * so, or, with nothing to show yet, sets `loadFailed` so the page offers Retry.
 */
import { defaultFeaturedVolume, type SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import type { SagaState } from "./page-model.js";

export interface SagaLoaderDeps {
  readonly state: SagaState;
  /** Reads the saved runs and the unlocks and makes the rows (words and all). */
  readonly fetchRows: () => Promise<readonly SagaVolumeRow[]>;
  /** The visit is still open: false once it was left or the scene went (checked after every await). */
  readonly alive: () => boolean;
  /** Draw again. */
  readonly changed: () => void;
  /** What to say when a later read fails with a shelf already shown. */
  readonly failedLine: () => string;
}

export class SagaLoader {
  readonly #deps: SagaLoaderDeps;
  #request = 0;

  constructor(deps: SagaLoaderDeps) {
    this.#deps = deps;
  }

  async load(force: boolean): Promise<void> {
    const { state } = this.#deps;
    const request = ++this.#request;
    const current = (): boolean => this.#deps.alive() && request === this.#request;
    let rows: readonly SagaVolumeRow[];
    try {
      rows = await this.#deps.fetchRows();
    } catch {
      if (!current()) return;
      if (state.rows.length === 0) state.loadFailed = true;
      else state.error = this.#deps.failedLine();
      this.#deps.changed();
      return;
    }
    if (!current()) return;
    state.loadFailed = false;
    // A second load (installed packs arriving a moment after boot, or a pack change) that finds the shelf as it is draws nothing:
    // rebuilding the whole screen under a player's finger dropped the tap it was in the middle of.
    const built = state.rows.length > 0;
    if (!force && built && !state.error && JSON.stringify(rows) === JSON.stringify(state.rows)) return;
    const picked = (state.rows.find((row) => row.volume.number === state.featured) ?? state.rows[0])?.volume.campaignId;
    const kept = built ? rows.find((row) => row.volume.campaignId === picked) : undefined;
    state.rows = rows;
    state.error = null;
    state.featured = kept ? kept.volume.number : defaultFeaturedVolume(rows);
    this.#deps.changed();
  }
}
