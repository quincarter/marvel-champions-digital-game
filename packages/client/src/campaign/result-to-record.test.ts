import { describe, expect, it } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { SaveMeta } from "../engine/game-storage.js";
import type { ResultToRecord } from "./room-binding.js";
import { createResultToRecordReader } from "./result-to-record.js";

const record = (attempt: boolean, id = "run-1"): CampaignRecord =>
  ({
    id,
    campaignId: "trors",
    createdAt: 100,
    history: [],
    ...(attempt ? { attempt: { nodeId: "crossbones" } } : {}),
  }) as unknown as CampaignRecord;

const won = {
  id: "g1",
  createdAt: 200,
  updatedAt: 300,
  status: "won",
  outcome: { result: "win" },
  campaignId: "trors",
  campaignNodeId: "crossbones",
} as unknown as SaveMeta;

function setup(bound: string | null = "run-1") {
  const said: (ResultToRecord | null)[] = [];
  const pending: ((saves: readonly SaveMeta[]) => void)[] = [];
  const state = { bound };
  const reader = createResultToRecordReader({
    listSaves: () => new Promise((resolve) => pending.push(resolve)),
    boundRunId: () => state.bound,
    set: (next) => said.push(next),
  });
  return { reader, said, pending, state };
}

describe("the host's result to record (issue #1568)", () => {
  it("says a won, unfolded game of the bound run waits to be recorded, and clears once the record is folded", async () => {
    const { reader, said, pending } = setup();
    const first = reader.refresh(record(true));
    pending[0]!([won]);
    await first;
    expect(said).toEqual([{ runId: "run-1", result: "win" }]);
    // The fold's record has no composed issue any more: nothing is left to record.
    const second = reader.refresh(record(false));
    pending[1]!([won]);
    await second;
    expect(said.at(-1)).toBeNull();
  });

  it("drops an older read that answers after a newer one", async () => {
    const { reader, said, pending } = setup();
    const older = reader.refresh(record(true));
    const newer = reader.refresh(record(false));
    pending[1]!([won]);
    await newer;
    pending[0]!([won]);
    await older;
    expect(said).toEqual([null]);
  });

  it("drops a read once the room is bound to another run, or cleared", async () => {
    const { reader, said, pending, state } = setup();
    const moved = reader.refresh(record(true));
    state.bound = "run-2";
    pending[0]!([won]);
    await moved;
    expect(said).toEqual([]);
    state.bound = "run-1";
    const cleared = reader.refresh(record(true));
    reader.clear();
    pending[1]!([won]);
    await cleared;
    expect(said).toEqual([null]);
  });

  it("says nothing to record when the saves cannot be read", async () => {
    const said: (ResultToRecord | null)[] = [];
    const reader = createResultToRecordReader({
      listSaves: () => Promise.reject(new Error("storage")),
      boundRunId: () => "run-1",
      set: (next) => said.push(next),
    });
    await reader.refresh(record(true));
    expect(said).toEqual([null]);
  });
});
