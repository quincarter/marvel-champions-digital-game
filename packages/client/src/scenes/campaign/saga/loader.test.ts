import { describe, expect, it } from "vitest";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { applyFailure, applyRows, settleRead } from "./loader.js";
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
  copies: [],
  confirmDelete: null,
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

describe("settleRead: the reconciliation barrier", () => {
  const options = { force: false, reconciling: false, failedLine: "Could not read your saved campaigns." };
  const archived = (): SagaState => {
    const state = fresh();
    applyRows(state, [row(1, "trors", "live")], false);
    state.refreshing = true;
    return state;
  };

  it("lets an ordinary refresh that overlaps the reconciliation neither change the rows nor end the barrier, whatever it came to", () => {
    const state = archived();
    // An ordinary read that started before the archive answers with the archived run still in it.
    expect(settleRead(state, { status: "ok", value: [row(1, "trors", "live")] }, options)).toBe(false);
    // Another one rejects: the stale rows are not touched, and the barrier holds.
    expect(settleRead(state, { status: "error" }, options)).toBe(false);
    expect(state.refreshing).toBe(true);
    expect(state.rows[0]!.status).toBe("live");
    expect(state.error).toBeNull();
  });

  it("is ended only by the reconciliation's own read: a good one replaces the rows", () => {
    const state = archived();
    expect(
      settleRead(state, { status: "ok", value: [row(1, "trors", "fresh")] }, { ...options, reconciling: true }),
    ).toBe(true);
    expect(state.rows[0]!.status).toBe("fresh");
  });

  it("is ended by a failed reconciliation read by clearing the stale rows, so the old run's buttons are gone", () => {
    const state = archived();
    expect(settleRead(state, { status: "error" }, { ...options, reconciling: true })).toBe(true);
    expect(state.rows).toEqual([]);
    expect(state.loadFailed).toBe(true);
  });

  it("does not take in a read that started before the barrier and answers after it ended", () => {
    const state = fresh();
    applyRows(state, [row(1, "trors", "fresh")], false);
    // The barrier is over; an ordinary read from before it answers late with the archived run.
    expect(settleRead(state, { status: "ok", value: [row(1, "trors", "live")] }, { ...options, fresh: false })).toBe(
      false,
    );
    expect(state.rows[0]!.status).toBe("fresh");
  });

  it("ignores a stale outcome, and an ordinary read settles normally once there is no barrier", () => {
    const state = archived();
    expect(settleRead(state, { status: "stale" }, { ...options, reconciling: true })).toBe(false);
    state.refreshing = false;
    expect(settleRead(state, { status: "ok", value: [row(1, "trors", "fresh"), row(2, "gmw")] }, options)).toBe(true);
    expect(state.rows).toHaveLength(2);
  });
});
