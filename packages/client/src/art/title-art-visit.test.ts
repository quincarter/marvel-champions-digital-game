import { describe, expect, it, vi } from "vitest";
import { TitleArtVisits } from "./title-art-visit.js";

const pool = [
  { key: "title-art:a", url: "/a" },
  { key: "title-art:b", url: "/b" },
  { key: "title-art:c", url: "/c" },
];

describe("TitleArtVisits", () => {
  it("never shows the same picture twice in a row", () => {
    const visits = new TitleArtVisits(pool, () => 0);
    const first = visits.choose(null, 1);
    const second = visits.choose(null, 1);
    expect(second?.key).not.toBe(first?.key);
  });

  it("uses the preloaded picture for the next visit, once", () => {
    const warm = vi.fn();
    const visits = new TitleArtVisits(pool, () => 0, warm);
    const first = visits.choose(null, 1)!;
    visits.preloadNext(null, 1);
    visits.preloadNext(null, 1);
    expect(warm).toHaveBeenCalledTimes(1);
    const warmed = warm.mock.calls[0]![0];
    expect(warmed.key).not.toBe(first.key);
    expect(visits.choose(null, 1)).toBe(warmed);
  });

  it("has nothing to show with an empty pool", () => {
    expect(new TitleArtVisits([], () => 0).choose(null, 1)).toBeNull();
  });
});
