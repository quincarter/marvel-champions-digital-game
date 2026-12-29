import { describe, expect, it } from "vitest";
import { type LayoutOptions, type Rect } from "../../view/layout.js";
import type { StackGroup } from "../../view/stack-state.js";
import { boardLayout } from "../board-layout.js";
import { chooseTableLayout } from "../index.js";
import { villainRowOf, villainRows } from "./face-off-groups.js";

const WIDE: readonly Rect[] = [
  [1024, 768],
  [1180, 820],
  [1130, 585],
  [1440, 900],
  [1920, 1080],
  [2560, 957],
].map(([width, height]) => ({ x: 0, y: 0, width: width!, height: height! }));

const OPTIONS: LayoutOptions = { playerCount: 1 };
const open = (group: StackGroup): LayoutOptions => ({
  ...OPTIONS,
  openGroup: { group, sideways: group === "schemes" },
});
const foot = (rect: Rect): number => rect.y + rect.height;

describe("Face-off's wide tables make way for a group that fans out", () => {
  it("names the row a group needs", () => {
    expect(villainRowOf("schemes")).toBe("schemes");
    expect(villainRowOf("enemies")).toBe("enemies");
    expect(villainRowOf("attached")).toBe("enemies");
    expect(villainRowOf("on:i7")).toBe("enemies");
    expect(villainRowOf("ally")).toBeNull();
    expect(villainRowOf(null)).toBeNull();
  });

  it("trades height between the villain's two rows only", () => {
    const rest = { schemes: 120, enemies: 220 };
    for (const side of ["schemes", "enemies"] as const) {
      const rows = villainRows(rest, side, { rows: 640, chips: 0 });
      expect(rows.schemes + rows.enemies).toBe(340);
      expect(rows.enemies).toBeGreaterThanOrEqual(104);
    }
    expect(villainRows(rest, "schemes", { rows: 640, chips: 0 }).schemes).toBeGreaterThan(rest.schemes);
    expect(villainRows(rest, "enemies", { rows: 640, chips: 0 }).schemes).toBeLessThan(rest.schemes);
    expect(villainRows(rest, null, { rows: 640, chips: 0 })).toEqual(rest);
  });

  for (const viewport of WIDE)
    it(`keeps your side still and every zone apart at ${viewport.width}x${viewport.height}`, async () => {
      await chooseTableLayout("face-off");
      const rest = boardLayout(viewport, OPTIONS);
      expect(rest.cardGroups).toEqual({ opens: true, alliesWhole: true, foldsForSchemes: true });
      expect(rest.minions).toEqual({ choice: "auto", compact: false });
      for (const group of ["schemes", "enemies", "attached", "ally", "upgrade"] as const) {
        const out = boardLayout(viewport, open(group));
        for (const name of ["playArea", "myPiles", "hand", "me", "villain", "actionBar"] as const)
          expect(out.zones[name], `${name} with ${group} out`).toEqual(rest.zones[name]);
        expect(foot(out.zones.threat!)).toBeLessThanOrEqual(out.zones.enemies!.y);
        expect(foot(out.zones.enemies!)).toBeLessThanOrEqual(out.zones.playArea!.y);
        expect(out.zones.enemies!.height).toBeGreaterThanOrEqual(104);
      }
      expect(boardLayout(viewport, open("schemes")).zones.threat!.height).toBeGreaterThan(rest.zones.threat!.height);
    });

  it("opens nothing with the villain phase along its foot", async () => {
    await chooseTableLayout("face-off");
    const options = { ...open("schemes"), villainFoot: 200 };
    const layout = boardLayout(WIDE[1]!, options);
    expect(layout.cardGroups?.opens).toBe(false);
  });
});
