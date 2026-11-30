import { describe, expect, it } from "vitest";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { applyFailure, applyRows } from "./loader.js";
import type { SagaState } from "./page-model.js";

const row = (number: number, campaignId: string, status = "fresh"): SagaVolumeRow =>
  ({ volume: { number, campaignId, name: campaignId }, status }) as unknown as SagaVolumeRow;

const fresh = (): SagaState => ({
  rows: [],
  featured: 1,
  confirmAbandon: false,
  volumesChosen: null,
  error: null,
  loadFailed: false,
  refreshing: false,
});

describe("applyRows", () => {
  it("takes the first rows in and says to draw", () => {
    const state = fresh();
    expect(applyRows(state, [row(1, "trors"), row(2, "gmw")], false)).toBe(true);
    expect(state.rows).toHaveLength(2);
  });

  it("keeps the featured volume by its campaign when a pack change reorders the numbers", () => {
    const state = fresh();
    applyRows(state, [row(1, "trors"), row(2, "gmw"), row(3, "mts")], false);
    state.featured = 2;
    applyRows(state, [row(1, "pack-campaign"), row(2, "trors"), row(3, "gmw"), row(4, "mts")], true);
    expect(state.rows.find((r) => r.volume.number === state.featured)!.volume.campaignId).toBe("gmw");
  });

  it("draws nothing for a shelf that is as it was, unless forced or a line is showing", () => {
    const state = fresh();
    applyRows(state, [row(1, "trors")], false);
    expect(applyRows(state, [row(1, "trors")], false)).toBe(false);
    expect(applyRows(state, [row(1, "trors")], true)).toBe(true);
    state.error = "Could not read your saved campaigns.";
    expect(applyRows(state, [row(1, "trors")], false)).toBe(true);
    expect(state.error).toBeNull();
  });

  it("clears an initial failure once a read works", () => {
    const state = fresh();
    applyFailure(state, "x");
    expect(state.loadFailed).toBe(true);
    applyRows(state, [row(1, "trors")], true);
    expect(state.loadFailed).toBe(false);
    expect(state.rows).toHaveLength(1);
  });
});

describe("applyFailure", () => {
  it("offers Try again when there is no shelf, and keeps a shelf that is shown, with a line", () => {
    const empty = fresh();
    applyFailure(empty, "Could not read your saved campaigns.");
    expect(empty.loadFailed).toBe(true);
    expect(empty.error).toBeNull();
    const shown = fresh();
    applyRows(shown, [row(1, "trors")], false);
    applyFailure(shown, "Could not read your saved campaigns.");
    expect(shown.loadFailed).toBe(false);
    expect(shown.rows).toHaveLength(1);
    expect(shown.error).toBe("Could not read your saved campaigns.");
  });
});
