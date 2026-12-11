import { describe, expect, it } from "vitest";
import { type HolderOrder, rankHolders } from "./holder-order";
import { lineStamp, newestHolder } from "../campaign/campaign-stamp";

/** Numbers as stamps: a bigger one is ahead of a smaller one, and 100 diverges from everything else. */
const cmp = (a: number, b: number): HolderOrder =>
  a === b ? "equal" : a === 100 || b === 100 ? "diverged" : a > b ? "ahead" : "behind";

describe("rankHolders", () => {
  it("reports nobody when no one holds a copy", () => {
    const out = rankHolders([{ id: "a", stamp: null }], cmp, (n) => n);
    expect(out).toEqual({ newest: null, newestIds: [], behind: [], diverged: [], none: ["a"] });
  });

  it("splits newest, behind and none in input order", () => {
    const out = rankHolders(
      [
        { id: "a", stamp: 3 },
        { id: "b", stamp: 1 },
        { id: "c", stamp: null },
        { id: "d", stamp: 3 },
      ],
      cmp,
      (n) => n,
    );
    expect(out).toEqual({ newest: 3, newestIds: ["a", "d"], behind: ["b"], diverged: [], none: ["c"] });
  });

  it("breaks a fork by weight and reports the other line as diverged", () => {
    const out = rankHolders(
      [
        { id: "a", stamp: 100 },
        { id: "b", stamp: 5 },
      ],
      cmp,
      (n) => (n === 100 ? 1 : 2),
    );
    expect(out.newest).toBe(5);
    expect(out.newestIds).toEqual(["b"]);
    expect(out.diverged).toEqual(["a"]);
  });

  it("keeps input order when weights tie", () => {
    const out = rankHolders(
      [
        { id: "a", stamp: 100 },
        { id: "b", stamp: 5 },
      ],
      cmp,
      () => 1,
    );
    expect(out.newestIds).toEqual(["a"]);
  });

  it("is what newestHolder is made of", () => {
    const holders = [
      { id: "x", stamp: lineStamp("run", 2) },
      { id: "y", stamp: lineStamp("run", 5) },
      { id: "z", stamp: null },
      { id: "w", stamp: lineStamp("other", 9) },
    ];
    const out = newestHolder(holders);
    expect(out.newest?.branch).toBe("other");
    expect(out.newestIds).toEqual(["w"]);
    expect(out.diverged).toEqual(["x", "y"]);
    expect(out.none).toEqual(["z"]);
  });
});
