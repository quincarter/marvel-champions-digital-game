import { describe, expect, test } from "vitest";
import { blockOf, type StatsBlockDeps } from "./player-stats-block-model.js";
import type { DashBlock } from "./player-stats-blocks.js";

const deps: StatsBlockDeps = {
  hasCard: () => false,
  cardPicture: () => null,
  heroPicture: () => null,
  villainPicture: () => null,
  linkGames: false,
};

describe("blockOf: the bars' accessible names", () => {
  test("a split tile names its whole bar from its label and parts", () => {
    const block = blockOf(
      {
        kind: "tiles",
        id: "t",
        tiles: [
          {
            kind: "split",
            id: "lose",
            label: "How you lose",
            parts: [
              { label: "Scheme", count: 3, tone: "caution" },
              { label: "Wiped", count: 1, tone: "ink" },
            ],
            detail: "",
          },
        ],
      } as DashBlock,
      deps,
    );
    const tile = block.kind === "tiles" ? block.tiles[0]! : null;
    expect(tile && tile.kind === "split" ? tile.summary : "").toBe("How you lose: Scheme 3, Wiped 1");
  });

  test("a stat row's loss bar is named by its causes, and a row without one says nothing", () => {
    const row = (losses?: readonly { cause: "scheme" | "villain"; label: string; count: number }[]) =>
      blockOf(
        { kind: "stat", id: "r", row: { id: "r", label: "Klaw", value: "2", detail: "", losses } } as DashBlock,
        deps,
      );
    const named = row([
      { cause: "scheme", label: "Scheme", count: 2 },
      { cause: "villain", label: "Villain", count: 1 },
    ]);
    const plain = row();
    expect(named.kind === "stat" ? named.row.lossSummary : null).toBe("Losses by cause: Scheme 2, Villain 1");
    expect(plain.kind === "stat" ? plain.row.lossSummary : null).toBe("");
  });
});
