import { describe, expect, it } from "vitest";
import { nodeOfCopy, rewardsOfCopy } from "./copy-rewards.js";

const copy = (record: string, rev = 1) => ({ runId: "r", rev, record });

describe("rewardsOfCopy", () => {
  it("reads a seat's optional grants and whether each is left out", () => {
    const record = JSON.stringify({
      seats: [
        {
          seatNumber: 2,
          grants: [{ cardId: "a", optional: true }, { cardId: "b", optional: true, leftOut: true }, { cardId: "c" }],
        },
        { seatNumber: 1, grants: [] },
      ],
    });
    expect(rewardsOfCopy(copy(record), 2)).toEqual([
      { cardId: "a", included: true },
      { cardId: "b", included: false },
    ]);
    expect(rewardsOfCopy(copy(record), 1)).toEqual([]);
  });

  it("ignores a copy of another run than the one the between state is for", () => {
    const record = JSON.stringify({ seats: [{ seatNumber: 1, grants: [{ cardId: "a", optional: true }] }] });
    expect(rewardsOfCopy(copy(record, 5), 1, "r")).toHaveLength(1);
    expect(rewardsOfCopy(copy(record, 5), 1, "other")).toEqual([]);
  });

  it("reads where the run stands, to tell one issue's phase from the next", () => {
    expect(nodeOfCopy(copy(JSON.stringify({ position: { nextNodeId: "issue-3" } }), 7))).toBe("issue-3");
    expect(nodeOfCopy(copy("{}", 8))).toBe("");
    expect(nodeOfCopy(null)).toBe("");
  });

  it("gives nothing for no copy, a copy that is not a run, or a seat it lacks", () => {
    expect(rewardsOfCopy(null, 1)).toEqual([]);
    expect(rewardsOfCopy(copy("not json", 2), 1)).toEqual([]);
    expect(rewardsOfCopy(copy("{}", 3), 1)).toEqual([]);
  });
});
