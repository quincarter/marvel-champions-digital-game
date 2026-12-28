import { describe, expect, it } from "vitest";
import { villainRow, type VillainPlace } from "../../view/villain-row.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout } from "../index.js";

describe("Playmat's villain row", () => {
  it("folds for the minions, and leaves its environment at the strip's foot with the side schemes out", async () => {
    await chooseTableLayout("playmat");
    const content = { minions: 3, attached: 0, environments: 1, mains: 1, sides: 5 };
    const layout = boardLayout(
      { x: 0, y: 0, width: 1180, height: 820 },
      { playerCount: 1, villainRow: content, openGroup: { group: "schemes", alone: false, sideways: true } },
    );
    expect(layout.cardGroups?.foldsForSchemes).toBeUndefined();
    const placed = (out: VillainPlace) =>
      villainRow(
        { zone: layout.zones.enemies!, attached: 0, grouped: true, out },
        {
          villain: null,
          hasVillain: true,
          otherVillains: 0,
          minions: content.minions,
          environments: content.environments,
          attachments: 0,
          chipRoom: 0,
        },
      );
    expect(placed("schemes").folded).toBeNull();
    expect(placed("schemes").layout.environments).toHaveLength(1);
    expect(placed("enemies").folded?.environments).toHaveLength(1);
  });
});
