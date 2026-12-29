import { describe, expect, it } from "vitest";
import type { EnvironmentPanel } from "./board-model.js";
import { captiveTileRoom, fitsGoalTile, goalTileRoom } from "./goal-tiles.js";

const ZONE = { x: 40, y: 70, width: 600, height: 300 };
const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({
    goal: { name: "chime", count: 2, max: 3 },
    counters: [{ name: "chime", count: 2 }],
    attachments: [],
    tuckedCount: 0,
    ...over,
  }) as EnvironmentPanel;

describe("goal tiles by the schemes", () => {
  it("keeps as a card one with no goal, a second count, or cards on it to press", () => {
    expect(fitsGoalTile(env())).toBe(true);
    const { goal: _goal, ...none } = env();
    expect(fitsGoalTile(none as EnvironmentPanel)).toBe(false);
    expect(fitsGoalTile(env({ counters: [{ name: "time", count: 1 }] }))).toBe(false);
    expect(fitsGoalTile(env({ tuckedCount: 1 }))).toBe(false);
    expect(fitsGoalTile(env({ attachments: [{}] as never }))).toBe(false);
  });

  it("lies under a column of schemes, side by side, without crowding them out", () => {
    const room = goalTileRoom(ZONE, 4, false, 1)!;
    expect(room.slots).toHaveLength(4);
    for (const slot of room.slots) {
      expect(slot.y).toBeGreaterThanOrEqual(room.rest.y + room.rest.height);
      expect(slot.y + slot.height).toBe(ZONE.y + ZONE.height);
      expect(slot.x + slot.width).toBeLessThanOrEqual(ZONE.x + ZONE.width);
    }
    expect(goalTileRoom({ ...ZONE, height: 150, width: 300 }, 1, false, 1)).toBeNull();
    // Too low, but wide: it stands at the schemes' side instead.
    const side = goalTileRoom({ ...ZONE, height: 150 }, 1, false, 1)!;
    expect(side.slots[0]!.x).toBeGreaterThanOrEqual(side.rest.x + side.rest.width);
    expect(goalTileRoom({ ...ZONE, width: 200 }, 4, false, 1)).toBeNull();
  });

  it("stands at the end of a row of schemes while each scheme keeps its width", () => {
    const row = { ...ZONE, width: 600, height: 70 };
    const room = goalTileRoom(row, 1, true, 1)!;
    expect(room.slots[0]!.x).toBeGreaterThanOrEqual(room.rest.x + room.rest.width);
    expect(room.slots[0]!.x + room.slots[0]!.width).toBeLessThanOrEqual(row.x + row.width);
    expect(goalTileRoom(row, 1, true, 4)).toBeNull();
    expect(goalTileRoom(row, 0, true, 1)).toBeNull();
  });
});

describe("a captive's tile by the schemes", () => {
  it("has a place even where a goal would be given none, inside the schemes' room", () => {
    for (const [area, across, schemes] of [
      [{ ...ZONE, width: 390, height: 70 }, true, 4],
      [{ ...ZONE, width: 200, height: 90 }, false, 1],
    ] as const) {
      expect(goalTileRoom(area, 1, across, schemes)).toBeNull();
      const { rest, slots } = captiveTileRoom(area, 1, across, schemes);
      expect(slots[0]!.width).toBeGreaterThanOrEqual(50);
      expect(slots[0]!.x).toBeGreaterThanOrEqual(rest.x + rest.width);
      expect(slots[0]!.x + slots[0]!.width).toBeLessThanOrEqual(area.x + area.width);
    }
  });
});
