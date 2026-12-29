import { describe, expect, it } from "vitest";
import { BURST_BOX, findPrintedBursts, READ_BOX, READ_HEIGHT, READ_WIDTH, type StatCardKind } from "./printed-burst.js";

type Colour = readonly [number, number, number];
const WHITE: Colour = [245, 245, 245];
const INK: Colour = [15, 15, 20];

/** The burst's outline as straight sides, near enough at the size a scan is read at. */
const SHAPE = [
  [67.5, 189],
  [54, 170],
  [38, 160.5],
  [63, 137],
  [72, 105],
  [61, 74.5],
  [105, 70],
  [130, 50],
  [145.4, 24.5],
  [175, 55],
  [210, 56],
  [257.5, 35],
  [247, 78],
  [254, 107],
  [287.2, 135.6],
  [264, 157],
  [247.3, 189],
] as const;

/** How far a point is inside the shape; negative outside. */
function depth(x: number, y: number): number {
  let inside = false;
  let nearest = Infinity;
  SHAPE.forEach(([ax, ay], index) => {
    const [bx, by] = SHAPE[(index + 1) % SHAPE.length]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length));
    nearest = Math.min(nearest, Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)));
  });
  return inside ? nearest : -nearest;
}

/** A dark card with a burst for each colour, its picture's middle and top at `x`, `top` of the card. */
function scan(bursts: readonly { x: number; top: number; width: number; colour: Colour; line?: Colour }[]): number[] {
  const pixels: number[] = [];
  for (let row = 0; row < READ_BOX.height; row++)
    for (let column = 0; column < READ_BOX.width; column++) {
      let colour = INK;
      for (const burst of bursts) {
        const scale = (burst.width * READ_WIDTH) / BURST_BOX.width;
        const left = burst.x * READ_WIDTH - (burst.width * READ_WIDTH) / 2;
        const at = depth(
          (column + READ_BOX.x - left) / scale + BURST_BOX.x,
          (row + READ_BOX.y - burst.top * READ_HEIGHT) / scale + BURST_BOX.y,
        );
        if (at > 0) colour = burst.colour;
        else if (at > -7) colour = burst.line ?? WHITE;
      }
      pixels.push(...colour, 255);
    }
  return pixels;
}

const BLUE: Colour = [62, 98, 140];
const RED: Colour = [142, 33, 37];
const SCH = { x: 0.0901, top: 0.1566, width: 0.198, colour: BLUE };
const ATK = { x: 0.0893, top: 0.2842, width: 0.198, colour: RED };

describe("finding the bursts a scan prints", () => {
  it("finds each stat where this scan prints it, not where the usual one does", () => {
    const off = 0.015;
    const found = findPrintedBursts(
      scan([
        { ...SCH, x: SCH.x + off, top: SCH.top - 0.01 },
        { ...ATK, x: ATK.x + off, top: ATK.top - 0.01 },
      ]),
      "enemy",
    );
    for (const [stat, at] of [
      ["SCH", SCH],
      ["ATK", ATK],
    ] as const) {
      expect(found[stat]!.x).toBeCloseTo(at.x + off, 2);
      expect(found[stat]!.top).toBeCloseTo(at.top - 0.01, 2);
      expect(found[stat]!.width).toBe(at.width);
    }
  });

  it("tells the scans' own colours from the brighter ones of the rebuilt cards", () => {
    const colours = (blue: Colour, red: Colour) =>
      findPrintedBursts(
        scan([
          { ...SCH, colour: blue },
          { ...ATK, colour: red },
        ]),
        "enemy",
      );
    expect(colours(BLUE, RED).ATK?.bright).toBe(false);
    const rebuilt = colours([18, 140, 192], [205, 40, 40]);
    expect([rebuilt.SCH?.bright, rebuilt.ATK?.bright]).toEqual([true, true]);
  });

  it("believes a burst with a pale outline only beside a clear one that is off by as much", () => {
    const pale = { ...ATK, line: [70, 60, 60] as const };
    expect(findPrintedBursts(scan([SCH, pale]), "enemy").ATK).not.toBeNull();
    expect(findPrintedBursts(scan([pale]), "enemy").ATK).toBeNull();
    expect(findPrintedBursts(scan([SCH, { ...pale, top: pale.top + 0.02 }]), "enemy").ATK).toBeNull();
  });

  it("finds nothing on a card that prints none there", () => {
    const kinds: readonly StatCardKind[] = ["hero", "alter_ego", "ally", "enemy"];
    for (const picture of [scan([]), scan([]).map((_value, index) => (index % 4 === 0 ? 180 : 40))])
      for (const kind of kinds)
        expect(Object.values(findPrintedBursts(picture, kind)).every((found) => found === null)).toBe(true);
  });
});
