/**
 * What the Saga does with what a load came to (the ordering itself is the host's: `CampaignHost.load` gives a newer request of the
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
