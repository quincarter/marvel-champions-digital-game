import { describe, expect, it } from "vitest";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { SagaLoader } from "./loader.js";
import type { SagaState } from "./page-model.js";

const row = (number: number, campaignId: string, status = "fresh"): SagaVolumeRow =>
  ({ volume: { number, campaignId, name: campaignId }, status }) as unknown as SagaVolumeRow;

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

function setup() {
  const state: SagaState = {
    rows: [],
    featured: 1,
    confirmAbandon: false,
    volumesChosen: null,
    error: null,
    loadFailed: false,
  };
  const reads: ReturnType<typeof deferred<readonly SagaVolumeRow[]>>[] = [];
  let alive = true;
  let draws = 0;
  const loader = new SagaLoader({
    state,
    fetchRows: () => {
      const read = deferred<readonly SagaVolumeRow[]>();
      reads.push(read);
      return read.promise;
    },
    alive: () => alive,
    changed: () => void draws++,
    failedLine: () => "Could not read your saved campaigns.",
  });
  return { state, reads, loader, leave: () => (alive = false), draws: () => draws };
}

describe("SagaLoader", () => {
  it("lets the newest load win when an older one finishes later", async () => {
    const { state, reads, loader } = setup();
    const first = loader.load(false);
    const second = loader.load(true);
    // The newer read answers first; the older, slower read must not overwrite it.
    reads[1]!.resolve([row(1, "trors", "done"), row(2, "gmw")]);
    await second;
    reads[0]!.resolve([row(1, "trors")]);
    await first;
    expect(state.rows).toHaveLength(2);
    expect(state.rows[0]!.status).toBe("done");
  });

  it("keeps the featured volume by its campaign when a pack change reorders the numbers", async () => {
    const { state, reads, loader } = setup();
    const first = loader.load(false);
    reads[0]!.resolve([row(1, "trors"), row(2, "gmw"), row(3, "mts")]);
    await first;
    state.featured = 2;
    const again = loader.load(true);
    reads[1]!.resolve([row(1, "pack-campaign"), row(2, "trors"), row(3, "gmw"), row(4, "mts")]);
    await again;
    expect(state.rows.find((r) => r.volume.number === state.featured)!.volume.campaignId).toBe("gmw");
  });

  it("says an initial failure so the page can offer Retry, and a retry that works clears it", async () => {
    const { state, reads, loader, draws } = setup();
    const first = loader.load(false);
    reads[0]!.reject(new Error("storage"));
    await first;
    expect(state.loadFailed).toBe(true);
    expect(state.rows).toHaveLength(0);
    expect(draws()).toBe(1);
    const retry = loader.load(true);
    reads[1]!.resolve([row(1, "trors")]);
    await retry;
    expect(state.loadFailed).toBe(false);
    expect(state.rows).toHaveLength(1);
  });

  it("keeps a shelf that is already shown when a later read fails, and says so", async () => {
    const { state, reads, loader } = setup();
    const first = loader.load(false);
    reads[0]!.resolve([row(1, "trors")]);
    await first;
    const later = loader.load(true);
    reads[1]!.reject(new Error("storage"));
    await later;
    expect(state.loadFailed).toBe(false);
    expect(state.rows).toHaveLength(1);
    expect(state.error).toBe("Could not read your saved campaigns.");
  });

  it("does nothing for a load that finishes after the visit was left, and draws nothing for an unchanged shelf", async () => {
    const { state, reads, loader, leave, draws } = setup();
    const first = loader.load(false);
    reads[0]!.resolve([row(1, "trors")]);
    await first;
    const drawn = draws();
    const same = loader.load(false);
    reads[1]!.resolve([row(1, "trors")]);
    await same;
    expect(draws()).toBe(drawn);
    const stale = loader.load(true);
    leave();
    reads[2]!.resolve([row(1, "trors"), row(2, "gmw")]);
    await stale;
    expect(state.rows).toHaveLength(1);
  });
});
