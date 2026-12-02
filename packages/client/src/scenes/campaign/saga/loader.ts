/**
 * What the Saga does with what a load came to (the ordering itself is the host's: `CampaignScreenHost.load` gives a newer request of the
 * same key the win, and an ended visit none). The featured volume is kept by its campaign (a pack change may reorder the numbers). A
 * failed read leaves a shelf already shown as it was with a line saying so, or, with nothing to show yet, sets `loadFailed` so the
 * page offers Try again.
 */
import { defaultFeaturedVolume, type SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import type { SagaState } from "./page-model.js";

/**
 * Takes `rows` into the state. Returns whether the screen must draw again: a second load (installed packs arriving a moment after
 * boot, or a pack change) that finds the shelf as it is draws nothing, since rebuilding the whole screen under a player's finger
 * dropped the tap it was in the middle of.
 */
export function applyRows(state: SagaState, rows: readonly SagaVolumeRow[], force: boolean): boolean {
  state.loadFailed = false;
  const built = state.rows.length > 0;
  if (!force && built && !state.error && JSON.stringify(rows) === JSON.stringify(state.rows)) return false;
  const picked = (state.rows.find((row) => row.volume.number === state.featured) ?? state.rows[0])?.volume.campaignId;
  const kept = built ? rows.find((row) => row.volume.campaignId === picked) : undefined;
  state.rows = rows;
  state.error = null;
  state.featured = kept ? kept.volume.number : defaultFeaturedVolume(rows);
  return true;
}

/** A read that failed: with no shelf yet the page offers Try again; with one it stays and says so. */
export function applyFailure(state: SagaState, line: string): void {
  if (state.rows.length === 0) state.loadFailed = true;
  else state.error = line;
}

/** What a read came to (the host's `LoadOutcome`). */
export type ReadOutcome =
  | { readonly status: "ok"; readonly value: readonly SagaVolumeRow[] }
  | { readonly status: "stale" }
  | { readonly status: "error" };

/**
 * Settles one read into the state. Returns whether the screen must draw again.
 *
 * The read after an archive (`reconciling`) is a BARRIER: while `state.refreshing` holds, no ordinary read (a pack change, a
 * language switch, an unlock) may touch the rows or end the barrier, whatever it came to, because it may have started before the
 * archive and carry the archived run; nor may one that STARTED before the barrier and answers after it ended (`fresh` false). Only the reconciliation's own read ends it: a successful one replaces the rows, a failed one
 * clears the stale rows (the page then offers Try again) rather than leave the old run's buttons.
 */
export function settleRead(
  state: SagaState,
  outcome: ReadOutcome,
  options: {
    readonly force: boolean;
    readonly reconciling: boolean;
    readonly failedLine: string;
    /** The read started after the last barrier began or ended; one that started before may carry an archived run (default true). */
    readonly fresh?: boolean;
  },
): boolean {
  if (outcome.status === "stale") return false;
  if (!options.reconciling && (state.refreshing || options.fresh === false)) return false;
  if (outcome.status === "error") {
    if (options.reconciling) state.rows = [];
    applyFailure(state, options.failedLine);
    return true;
  }
  return applyRows(state, outcome.value, options.force) || options.reconciling;
}
