import { beforeAll, describe, expect, it } from "vitest";
import { chooseTableLayout } from "../index.js";
import { wideRow, wideRowKeepsSizes } from "../wide-rows-cases.js";

describe("Playmat's villain row on an ultrawide table", () => {
  beforeAll(async () => {
    expect(await chooseTableLayout("playmat")).toBe("playmat");
  }, 30_000);

  wideRowKeepsSizes(false);

  it("gives the other villains the largest rows the minions leave room for", () => {
    const row = (minions: number, others: number) => ({ minions, others, environments: 0, attached: 0, out: null });
    const lines = ({ wide }: ReturnType<typeof wideRow>): number => new Set(wide.layout.others.map(({ y }) => y)).size;
    const two = wideRow([3440, 1440], row(2, 3), false);
    expect(lines(two)).toBe(2);
    expect(two.wide.layout.others[0]!.width).toBeGreaterThan(two.usual.layout.others[0]!.width * 1.2);
    expect(lines(wideRow([3440, 1440], row(1, 3), false))).toBe(1);
    // Minions the player lays in rows keep to the width of theirs, beside a larger villain.
    const rows = wideRow([2560, 1080], { ...row(6, 1), choice: "row" }, false);
    expect(rows.wide.layout.others[0]!.height).toBeGreaterThan(rows.usual.layout.others[0]!.height);
    // Nothing is left there to grow into.
    const full = wideRow([1280, 600], row(2, 3), false);
    expect(full.wide.layout).toEqual(full.usual.layout);
  });
});
