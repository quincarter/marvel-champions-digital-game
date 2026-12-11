import { describe, expect, it } from "vitest";
import { type LogStamp, checkpointOf, compareLogStamps, newestLogHolder } from "./log-stamp";

const s = (count: number, sum: string, over: Partial<LogStamp> = {}): LogStamp => ({
  gid: "g",
  epoch: 1,
  count,
  sum,
  ...over,
});

describe("checkpointOf", () => {
  it("rounds down to the checkpoint", () => {
    expect(checkpointOf(0)).toBe(0);
    expect(checkpointOf(9)).toBe(0);
    expect(checkpointOf(10)).toBe(10);
    expect(checkpointOf(37)).toBe(30);
  });
});

describe("compareLogStamps", () => {
  it("is equal for the same count and sum", () => {
    expect(compareLogStamps(s(25, "x"), s(25, "x"))).toBe("equal");
  });

  it("is diverged for the same count and another sum", () => {
    expect(compareLogStamps(s(25, "x"), s(25, "y"))).toBe("diverged");
  });

  it("is ahead by a proven prefix at the same checkpoint, and behind the other way", () => {
    expect(compareLogStamps(s(27, "x"), s(23, "x"))).toBe("ahead");
    expect(compareLogStamps(s(23, "x"), s(27, "x"))).toBe("behind");
  });

  it("is diverged when the sum disagrees at the shorter checkpoint", () => {
    expect(compareLogStamps(s(27, "x"), s(23, "y"))).toBe("diverged");
  });

  it("needs a proof for a longer log at a later checkpoint", () => {
    expect(compareLogStamps(s(45, "z"), s(23, "x"))).toBe("diverged");
    expect(compareLogStamps(s(45, "z"), s(23, "x"), (_st, at) => (at === 20 ? "x" : undefined))).toBe("ahead");
    expect(compareLogStamps(s(23, "x"), s(45, "z"), (_st, at) => (at === 20 ? "x" : undefined))).toBe("behind");
    expect(compareLogStamps(s(45, "z"), s(23, "x"), () => "other")).toBe("diverged");
  });

  it("treats a short log as a prefix of a long one through checksums[0] at checkpoint 0", () => {
    const sumAt = (_st: LogStamp, at: number) => (at === 0 ? "c0" : undefined);
    expect(compareLogStamps(s(25, "c20"), s(3, "c0"), sumAt)).toBe("ahead");
    expect(compareLogStamps(s(3, "c0"), s(25, "c20"), sumAt)).toBe("behind");
    expect(compareLogStamps(s(25, "c20"), s(3, "other"), sumAt)).toBe("diverged");
  });

  it("orders by epoch and diverges on another gid", () => {
    expect(compareLogStamps(s(5, "x", { epoch: 2 }), s(50, "y"))).toBe("ahead");
    expect(compareLogStamps(s(50, "y"), s(5, "x", { epoch: 2 }))).toBe("behind");
    expect(compareLogStamps(s(5, "x", { gid: "other" }), s(5, "x"))).toBe("diverged");
  });
});

describe("newestLogHolder", () => {
  it("ranks holders of one game", () => {
    const out = newestLogHolder([
      { id: "a", stamp: s(23, "x") },
      { id: "b", stamp: s(27, "x") },
      { id: "c", stamp: null },
      { id: "d", stamp: s(27, "x") },
      { id: "e", stamp: s(27, "bad") },
    ]);
    expect(out.newestIds).toEqual(["b", "d"]);
    expect(out.behind).toEqual(["a"]);
    expect(out.diverged).toEqual(["e"]);
    expect(out.none).toEqual(["c"]);
  });
});
