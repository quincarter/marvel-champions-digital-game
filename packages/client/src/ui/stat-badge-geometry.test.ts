import { describe, expect, test } from "vitest";
import { CARD_ASPECT, cardStatColumn, type BadgeSlot, type Rect } from "../view/layout.js";
import { desktopTypeSize } from "../view/desktop-type.js";
import {
  badgeOverhang,
  chipReach,
  estimatedTextSize,
  STAT_BADGE_STROKE,
  statBadgeGeometry,
  type ChipReach,
  type StatBadgeGeometry,
} from "./stat-badge-geometry.js";

interface Stat {
  readonly bonus: "" | "+1" | "-1" | "+10";
  readonly star: boolean;
}

function geometryOf(size: number, stat: Stat, desktop: boolean, stackChip: ChipReach | null = null): StatBadgeGeometry {
  return statBadgeGeometry({
    size,
    labelWidth: estimatedTextSize("THW", 8, desktop).width,
    bonusText: stat.bonus ? estimatedTextSize(stat.bonus, Math.max(8, Math.round(size * 0.28)), desktop) : null,
    star: stat.star,
    consequential: true,
    stackChip,
  });
}

/** A shape's outer box: an outline is centered on the edge, so half of it lies outside. */
const outlined = (rect: Rect, stroke: number): Rect => ({
  x: rect.x - stroke / 2,
  y: rect.y - stroke / 2,
  width: rect.width + stroke,
  height: rect.height + stroke,
});
const plateOf = (at: StatBadgeGeometry): Rect => outlined(at.consequential!, STAT_BADGE_STROKE.consequential);
const chipOf = (at: StatBadgeGeometry): Rect | null => at.chip && outlined(at.chip, STAT_BADGE_STROKE.chip);
const starOf = (at: StatBadgeGeometry): Rect | null =>
  at.star &&
  outlined(
    {
      x: at.star.x - at.star.radius,
      y: at.star.y - at.star.radius,
      width: at.star.radius * 2,
      height: at.star.radius * 2,
    },
    STAT_BADGE_STROKE.star,
  );
/** A two-digit number in the stat face (half an em a digit) with its ink outline. */
function numberOf(at: StatBadgeGeometry, size: number, desktop: boolean): Rect {
  const font = desktopTypeSize(Math.max(10, Math.round(size * 0.52)), desktop);
  const box = { x: at.number.x - font / 2, y: at.number.y - font * 0.45, width: font, height: font * 0.9 };
  return outlined(box, Math.max(2, Math.round(size * 0.09)));
}

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width - 0.01 &&
  b.x < a.x + a.width - 0.01 &&
  a.y < b.y + b.height - 0.01 &&
  b.y < a.y + a.height - 0.01;
const placed = (rect: Rect, slot: BadgeSlot): Rect => ({ ...rect, x: rect.x + slot.cx, y: rect.y + slot.cy });

const STATS: readonly Stat[] = (["", "+1", "-1", "+10"] as const).flatMap((bonus) => [
  { bonus, star: false },
  { bonus, star: true },
]);

/** The badge columns the board lays out for an ally: cards from a phone's crowded row to a big desktop one. */
const COLUMNS = [120, 140, 170, 200, 260, 340, 420].flatMap((height) =>
  [0, 20, 40].flatMap((strips) => {
    const face: Rect = { x: 0, y: 0, width: height * CARD_ASPECT - 6, height: height - 6 };
    const { badges } = cardStatColumn({ ...face, height: face.height - strips }, 2, true, {
      labels: ["THW", "ATK"],
      card: face,
      face,
    });
    return [{ name: `${height}px card, ${strips}px of strips, ${badges[0]!.size}px badges`, badges, face }];
  }),
);

describe.each([
  ["phone", false],
  ["desktop", true],
] as const)("an ally's consequential damage plate (%s type)", (_name, desktop) => {
  test.each(COLUMNS)("covers nothing of its own badge: $name", ({ badges }) => {
    const { size } = badges[0]!;
    for (const stat of STATS) {
      const at = geometryOf(size, stat, desktop);
      const says = JSON.stringify(stat);
      const plate = plateOf(at);
      expect(overlap(plate, numberOf(at, size, desktop)), `${says}: the number`).toBe(false);
      expect(overlap(plate, at.ribbon), `${says}: the stat's name`).toBe(false);
      const [chip, star] = [chipOf(at), starOf(at)];
      expect(chip !== null, says).toBe(stat.bonus !== "");
      expect(star !== null, says).toBe(stat.star);
      if (chip) expect(overlap(plate, chip), `${says}: the bonus chip`).toBe(false);
      if (star) expect(overlap(plate, star), `${says}: the star`).toBe(false);
    }
  });

  test.each(COLUMNS)("and nothing of the badge stacked with it, nor leaves the card: $name", ({ badges, face }) => {
    const [first, second] = badges as [BadgeSlot, BadgeSlot];
    for (const upper of STATS) {
      for (const lower of STATS) {
        const says = `${JSON.stringify(upper)} over ${JSON.stringify(lower)}`;
        const chips = [upper, lower].map((stat) => chipReach(geometryOf(first.size, stat, desktop).chip));
        const widest = chips.reduce((a, b) => (b && (!a || b.right > a.right) ? b : a), null);
        const top = geometryOf(first.size, upper, desktop, widest);
        const next = geometryOf(second.size, lower, desktop, widest);
        for (const [own, ownSlot, other, otherSlot] of [
          [top, first, next, second],
          [next, second, top, first],
        ] as const) {
          const plate = placed(plateOf(own), ownSlot);
          const { size } = otherSlot;
          const burst: Rect = { x: -size / 2, y: -size / 2, width: size, height: size };
          const parts = [other.ribbon, burst, plateOf(other), chipOf(other), starOf(other)];
          for (const part of parts) if (part) expect(overlap(plate, placed(part, otherSlot)), says).toBe(false);
          expect(plate.x + plate.width, says).toBeLessThanOrEqual(face.width);
        }
      }
    }
  });
});

describe("statBadgeGeometry", () => {
  test("a star keeps to the right shoulder, and leads the bonus chip when there is one (#766, #935)", () => {
    for (const { badges } of COLUMNS) {
      const { size } = badges[0]!;
      const alone = geometryOf(size, { bonus: "", star: true }, false);
      expect(alone.star!.x).toBeGreaterThan(size / 4);
      expect(alone.star!.y + alone.star!.radius).toBeGreaterThan(0);
      const { chip, star } = geometryOf(size, { bonus: "+1", star: true }, false);
      expect(star!.x - star!.radius).toBeGreaterThan(chip!.x);
      expect(star!.x + star!.radius).toBeLessThan(chip!.textX - estimatedTextSize("+1", 8, false).width / 2);
      expect(star!.y - star!.radius).toBeGreaterThan(chip!.y);
      expect(star!.y + star!.radius).toBeLessThan(chip!.y + chip!.height);
    }
  });

  test("a stat with no consequential damage gets no plate", () => {
    const parts = { size: 40, labelWidth: 24, bonusText: null, star: false, consequential: false };
    expect(statBadgeGeometry(parts).consequential).toBeNull();
  });

  test("a row that ends at an edge can keep room for all that hangs off its last badge", () => {
    for (const size of [30, 44, 62]) {
      expect(badgeOverhang(size, "SCH", 0, false)).toBe(0);
      for (const stat of STATS.filter(({ bonus, star }) => bonus !== "" || star)) {
        const at = geometryOf(size, stat, true);
        const reach = size / 2 + badgeOverhang(size, "SCH", Number(stat.bonus), stat.star);
        for (const part of [chipOf(at), starOf(at)])
          if (part) expect(reach, stat.bonus).toBeGreaterThanOrEqual(part.x + part.width);
      }
    }
  });
});
