import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { pictureTilePlan, tagRoomOf, tagSpot } from "./picture-tile.js";

const rect: Rect = { x: 100, y: 200, width: 90, height: 120 };

const planOf = (plates: readonly string[]) =>
  pictureTilePlan({
    rect,
    stats: [
      { label: "ATK", value: "1" },
      { label: "SCH", value: "1" },
    ],
    bar: true,
    hero: false,
    counters: 0,
    attachments: 1,
    plates: plates.map((words) => ({ words, rank: 1 })),
    name: "Drone",
  });

const meet = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("a tag on a picture tile", () => {
  it("covers no status, attached card or name", () => {
    const plan = planOf(["Stunned"]);
    const spot = tagSpot(tagRoomOf(rect, plan), 60, 18)!;
    const at = { ...spot, x: spot.x + rect.x, y: spot.y + rect.y };
    const held = [...plan.plates, ...plan.thumbs, plan.name.rect].filter((each) => each !== null);
    expect(held.length).toBeGreaterThan(2);
    for (const other of held) expect(meet(at, other)).toBe(false);
  });

  it("has no place where it would cover one, or on a tile narrower than it", () => {
    expect(tagSpot(tagRoomOf(rect, planOf(["Stunned", "Confused", "Tough", "Guard"])), 80, 40)).toBeNull();
    expect(tagSpot(tagRoomOf(rect, planOf([])), 95, 18)).toBeNull();
  });
});
